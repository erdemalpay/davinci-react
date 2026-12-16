import { format } from "date-fns";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdCoffee, MdStop, MdVisibilityOff } from "react-icons/md";
import { toast } from "react-toastify";
import { useUserContext } from "../../context/User.context";
import { useTemporarilyHiddenModal } from "../../hooks/useTemporarilyHiddenModal";
import {
  Break,
  BreakTypeEnum,
  breakTypeOf,
  busyStateLabels,
} from "../../types";
import {
  useBreakMutations,
  useGetBreakDailyAllowance,
  useGetBreaksByDate,
} from "../../utils/api/break";
import { getBreakAllowance } from "./breakAllowance";

export const BreakOverlay = () => {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const { updateBreak } = useBreakMutations();
  const [currentBreak, setCurrentBreak] = useState<Break | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const { isModalHidden, handleHideModal, handleShowModal } =
    // Hidden, it stays a strip at the top until clicked.
    useTemporarilyHiddenModal(!!currentBreak, false);

  const todayDate = format(new Date(), "yyyy-MM-dd");
  const activeBreaks = useGetBreaksByDate(todayDate);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user) {
      setCurrentBreak(null);
      return;
    }

    if (activeBreaks) {
      const userActiveBreak = activeBreaks.find(
        (breakRecord) =>
          (typeof breakRecord.user === "string"
            ? breakRecord.user
            : breakRecord.user._id) === user._id && !breakRecord.finishHour
      );
      setCurrentBreak(userActiveBreak || null);
    }
  }, [activeBreaks, user]);

  const breakType = breakTypeOf(currentBreak ?? undefined);
  // "You're on a break" / "Recommending a game" / ... with the note for
  // "Other".
  const stateTitle =
    breakType === BreakTypeEnum.BREAK
      ? t("You're on a break")
      : breakType === BreakTypeEnum.OTHER && currentBreak?.note
      ? `${t(busyStateLabels[breakType])}: ${currentBreak.note}`
      : t(busyStateLabels[breakType]);

  const handleEndBreak = () => {
    if (!currentBreak) return;

    const finishHour = format(new Date(), "HH:mm");
    updateBreak({
      id: currentBreak._id.toString(),
      updates: { finishHour },
    });
    toast.success(
      breakType === BreakTypeEnum.BREAK
        ? t("Break ended")
        : t("You are available again")
    );
  };

  const getBreakDuration = () => {
    if (!currentBreak || !currentBreak.startHour) return "0";

    const today = format(new Date(), "yyyy-MM-dd");
    const startTime = new Date(`${today}T${currentBreak.startHour}:00`);

    const diffMs = currentTime.getTime() - startTime.getTime();
    const diffMinutes = Math.max(0, Math.floor(diffMs / (1000 * 60)));

    return diffMinutes.toString();
  };

  // The daily break allowance, for real breaks only.
  const isBreak = !!currentBreak && breakType === BreakTypeEnum.BREAK;
  const dailyAllowance = useGetBreakDailyAllowance(
    currentBreak?.date ?? todayDate,
    isBreak
  );
  const allowance =
    isBreak && dailyAllowance
      ? getBreakAllowance(
          dailyAllowance.limitMinutes,
          dailyAllowance.usedMinutes,
          Number(getBreakDuration())
        )
      : null;
  const usedUpText = t("Your daily break allowance is used up");
  const allowanceText = !allowance?.warning
    ? null
    : allowance.remainingMinutes > 0
    ? t("{{minutes}} minutes of your daily break left", {
        minutes: allowance.remainingMinutes,
      })
    : allowance.remainingMinutes === 0
    ? usedUpText
    : t(
        "You have gone over your daily break allowance by {{minutes}} minutes",
        {
          minutes: -allowance.remainingMinutes,
        }
      );

  // Each warning pops up once per break.
  const warnedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentBreak || !allowance?.warning) return;
    const key = `${currentBreak._id}-${allowance.warning}`;
    if (warnedRef.current === key) return;
    warnedRef.current = key;
    toast.warning(allowance.warning === "usedUp" ? usedUpText : allowanceText);
  }, [currentBreak, allowance?.warning, allowanceText, usedUpText]);

  if (!user || !currentBreak) {
    return null;
  }

  if (isModalHidden) {
    return (
      <div
        onClick={handleShowModal}
        className="fixed top-16 left-0 right-0 z-40 cursor-pointer"
      >
        <div className="busy-strip shadow-sm">
          <div className="bg-gradient-to-r from-orange-500 to-red-500">
            <div className="px-4 py-1">
              <div className="flex items-center justify-center gap-2">
                <MdCoffee className="text-white text-sm" />
                <span className="text-white text-sm font-medium">
                  {stateTitle} - {getBreakDuration()} {t("minutes")}
                </span>
                {allowanceText && (
                  <span className="text-white text-sm font-bold">
                    · {allowanceText}
                  </span>
                )}
                <span className="text-white/70 text-xs">
                  ({t("Click to open")})
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 z-[9999] flex items-center justify-center">
      <div className="bg-white rounded-2xl p-8 max-w-md w-[90%] mx-4 text-center shadow-2xl">
        <div className="mb-6">
          <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <MdStop className="text-4xl text-orange-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">
            {stateTitle}
          </h2>
          <p className="text-gray-600">
            {t("Started at")} {currentBreak.startHour}
          </p>
        </div>

        <div className="mb-6">
          <div className="text-4xl font-bold text-orange-600 mb-2">
            {getBreakDuration()}
          </div>
          <p className="text-gray-500">{t("minutes")}</p>
          {allowanceText && (
            <p className="mt-3 text-red-600 font-semibold">{allowanceText}</p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleHideModal}
            className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-4 px-6 rounded-xl transition-colors duration-200 text-lg flex items-center justify-center gap-2"
          >
            <MdVisibilityOff className="text-xl" />
            {t("Hide")}
          </button>
          <button
            onClick={handleEndBreak}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-4 px-6 rounded-xl transition-colors duration-200 text-lg"
          >
            {t("End")}
          </button>
        </div>
      </div>
    </div>
  );
};
