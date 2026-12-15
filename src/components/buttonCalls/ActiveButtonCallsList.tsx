import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaDice } from "react-icons/fa";
import { HiBellAlert } from "react-icons/hi2";
import { MdOutlineRestaurantMenu, MdOutlineRoomService } from "react-icons/md";
import { useDataContext } from "../../context/Data.context";
import { useLocationContext } from "../../context/Location.context";
import { useUserContext } from "../../context/User.context";
import {
  ButtonCall,
  ButtonCallType,
  ButtonCallTypeEnum,
  DeclineReasonEnum,
  GmCallReasonEnum,
  isAssignedCallType,
  TableNoticeAction,
  UserGameUpdateType,
} from "../../types";
import {
  useClaimButtonCallMutation,
  useDeclineButtonCallMutation,
  useFinishButtonCallMutation,
  useGetActiveButtonCalls,
} from "../../utils/api/buttonCall";
import { useBreakWarning } from "../../hooks/useBreakWarning";
import { getServerBreakWarning } from "../../utils/breakWarningRequired";
import { format } from "date-fns";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import {
  KnownGamePrompt,
  KnownGamePromptState,
  knowsGame,
} from "../user/KnownGamePrompt";
import { DeclineCallDialog } from "./DeclineCallDialog";

const gmCallReasonLabels: Record<GmCallReasonEnum, string> = {
  [GmCallReasonEnum.RECOMMENDATION]: "Game recommendation",
  [GmCallReasonEnum.EXPLANATION]: "Game explanation",
  [GmCallReasonEnum.QUESTION]: "Question about the game",
};

export function ActiveButtonCallsList() {
  const { t } = useTranslation();
  const { mutate: finishButtonCall } = useFinishButtonCallMutation();
  const { mutate: declineButtonCall } = useDeclineButtonCallMutation();
  const { mutate: claimButtonCall } = useClaimButtonCallMutation();
  const { user } = useUserContext();
  const { users, games, user: me } = useDataContext();
  const { selectedLocationId } = useLocationContext();
  const buttonCalls = useGetActiveButtonCalls(ButtonCallType.ACTIVE);
  const activeButtonCalls = buttonCalls?.reduce(
    (acc: { active: typeof buttonCalls }, buttonCall) => {
      if (
        buttonCall?.location == selectedLocationId &&
        !buttonCall?.finishHour
      ) {
        acc.active.push(buttonCall);
      }
      return acc;
    },
    { active: [] }
  ).active;

  const [callToDecline, setCallToDecline] = useState<ButtonCall | null>(null);
  // Declining a call to go on a break, waiting for the break warning.
  const [breakDeclinePending, setBreakDeclinePending] =
    useState<ButtonCall | null>(null);
  const {
    warning: breakWarning,
    text: breakWarningText,
    textFor: breakWarningTextFor,
  } = useBreakWarning();
  // The warning text when the API asked for the confirmation.
  const [serverWarningText, setServerWarningText] = useState<string | null>(
    null
  );
  // Declined saying they don't know a game that is on their list.
  const [knownGamePrompt, setKnownGamePrompt] =
    useState<KnownGamePromptState | null>(null);
  // A tapped call: close it, or take it over when possible.
  const [callForActions, setCallForActions] = useState<ButtonCall | null>(null);

  // Someone handles one call at a time (game master or service call), so
  // someone with an open call can't take over another one.
  const hasOwnOpenCall = activeButtonCalls.some(
    (call) => isAssignedCallType(call.type) && call.assignedTo === user?._id
  );
  const canTakeOver = (call: ButtonCall) =>
    isAssignedCallType(call.type) &&
    call.assignedTo !== user?._id &&
    !hasOwnOpenCall;

  // Çağrıları tipine göre grupla
  const groupedCalls = {
    gameMasterAndTable: activeButtonCalls.filter(
      (call) =>
        call.type === ButtonCallTypeEnum.GAMEMASTERCALL ||
        call.type === ButtonCallTypeEnum.TABLECALL
    ),
    order: activeButtonCalls.filter(
      (call) => call.type === ButtonCallTypeEnum.ORDERCALL
    ),
    orderReady: activeButtonCalls.filter(
      (call) => call.type === ButtonCallTypeEnum.ORDERREADYCALL
    ),
  };

  function getBackgroundColor(type: ButtonCallTypeEnum) {
    switch (type) {
      case ButtonCallTypeEnum.TABLECALL:
        return "bg-green-500 hover:bg-green-600";
      case ButtonCallTypeEnum.GAMEMASTERCALL:
        return "bg-blue-500 hover:bg-blue-600";
      case ButtonCallTypeEnum.ORDERCALL:
        return "bg-orange-500 hover:bg-orange-600";
      case ButtonCallTypeEnum.ORDERREADYCALL:
        return "bg-purple-500 hover:bg-purple-600";
      default:
        return "bg-green-500 hover:bg-green-600";
    }
  }

  function getIcon(type: ButtonCallTypeEnum) {
    switch (type) {
      case ButtonCallTypeEnum.TABLECALL:
        return <HiBellAlert className="text-lg sm:text-xl" />;
      case ButtonCallTypeEnum.GAMEMASTERCALL:
        return <FaDice className="text-lg sm:text-xl" />;
      case ButtonCallTypeEnum.ORDERCALL:
        return <MdOutlineRestaurantMenu className="text-lg sm:text-xl" />;
      case ButtonCallTypeEnum.ORDERREADYCALL:
        return <MdOutlineRoomService className="text-lg sm:text-xl" />;
      default:
        return <HiBellAlert className="text-lg sm:text-xl" />;
    }
  }

  function handleChipClose(buttonCall: ButtonCall) {
    const now = new Date();
    const formattedTime = now.toLocaleTimeString("tr-TR", { hour12: false });

    if (buttonCall)
      finishButtonCall({
        location: selectedLocationId,
        tableName: buttonCall.tableName,
        hour: formattedTime,
        type: buttonCall.type,
        id: buttonCall._id,
      });
  }

  const [timeAgo, setTimeAgo] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeAgo(() => {
        const newTimes: { [key: string]: string } = {};
        activeButtonCalls.forEach((buttonCall) => {
          const diffInSeconds = getElapsedSeconds(buttonCall.startHour);
          const uniqueKey = String(buttonCall._id);
          newTimes[uniqueKey] = formatTimeAgo(diffInSeconds);
        });
        return newTimes;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [activeButtonCalls]);

  const getElapsedSeconds = (startHour: string): number => {
    const timeParts = startHour.split(":").map(Number);
    if (timeParts.length !== 3 || timeParts.some(isNaN)) return 0;

    const [hours, minutes, seconds] = timeParts;
    const startTime = new Date();
    startTime.setHours(hours, minutes, seconds, 0);

    const now = new Date();
    return Math.floor((now.getTime() - startTime.getTime()) / 1000);
  };

  const formatTimeAgo = (seconds: number): string => {
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
      seconds % 60
    ).padStart(2, "0")}`;
  };

  // Title of a game master call: why the table called, which game and who
  // is assigned.
  const getGmCallDetails = (buttonCall: ButtonCall) => {
    const parts = [];
    if (buttonCall.gmCallReason) {
      parts.push(t(gmCallReasonLabels[buttonCall.gmCallReason]));
    }
    if (buttonCall.game) {
      const gameName = games?.find((g) => g._id === buttonCall.game)?.name;
      if (gameName) parts.push(gameName);
    }
    const assigneeName = users?.find(
      (u) => u._id === buttonCall.assignedTo
    )?.name;
    parts.push(
      assigneeName ? `${t("Assigned to")}: ${assigneeName}` : t("Unassigned")
    );
    if (buttonCall.explainerUnavailable) {
      parts.push(t("Nobody left who knows the game"));
      const lastNotice = buttonCall.tableNotices?.at(-1)?.action;
      parts.push(
        t(
          lastNotice === TableNoticeAction.CLOSED
            ? "The table chose to keep waiting"
            : lastNotice
            ? "The table saw the message"
            : "The table hasn't seen the message yet"
        )
      );
    }
    return parts.join(" · ");
  };

  const renderCallGroup = (
    calls: typeof activeButtonCalls,
    type: ButtonCallTypeEnum
  ) => {
    if (calls.length === 0) return null;

    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="text-gray-600 flex-shrink-0">{getIcon(type)}</div>

        <div className="text-gray-400 text-xs sm:text-sm flex-shrink-0">─</div>

        <div className="flex flex-wrap gap-1 sm:gap-1.5">
          {calls.map((buttonCall) => {
            const uniqueKey = String(buttonCall._id);
            const isGmCall =
              buttonCall.type === ButtonCallTypeEnum.GAMEMASTERCALL;
            // Game master and service calls are assigned to a person.
            const isAssigned = isAssignedCallType(buttonCall.type);
            const isMine = isAssigned && buttonCall.assignedTo === user?._id;
            const assigneeName = isAssigned
              ? users?.find((u) => u._id === buttonCall.assignedTo)?.name
              : undefined;
            const gameName = buttonCall.game
              ? games?.find((g) => g._id === buttonCall.game)?.name
              : undefined;
            return (
              <div
                key={uniqueKey}
                className={`${getBackgroundColor(
                  buttonCall.type
                )} relative group text-white px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow-sm transition-all duration-200 flex items-center gap-1 sm:gap-1.5 cursor-pointer min-h-[24px] sm:min-h-[28px]`}
                title={`${buttonCall.tableName} - ${
                  timeAgo[uniqueKey] || "00:00"
                }${isAssigned ? ` - ${getGmCallDetails(buttonCall)}` : ""}`}
                {...(!isMine && {
                  role: "button",
                  "aria-label": `${buttonCall.tableName} - ${t(
                    canTakeOver(buttonCall)
                      ? "Take over or close"
                      : "Close call"
                  )}`,
                  onClick: () => setCallForActions(buttonCall),
                })}
                {...(isMine && {
                  role: "button",
                  "aria-label": `${buttonCall.tableName} - ${t(
                    "Taken care of or not"
                  )}`,
                  onClick: () => setCallToDecline(buttonCall),
                })}
              >
                {/* Bana atanan çağrı: sadece halka yanıp söner, yazılar okunur kalır */}
                {isMine && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1 rounded-full ring-4 ring-red-600 animate-pulse"
                  />
                )}

                {/* Masa Adı */}
                <span className="text-[10px] sm:text-xs font-semibold whitespace-nowrap">
                  {buttonCall.tableName}
                </span>

                {/* 44: hangi kata */}
                {buttonCall.type === ButtonCallTypeEnum.ORDERREADYCALL &&
                  buttonCall.upstairs !== undefined && (
                    <span className="text-[9px] sm:text-[10px] font-semibold whitespace-nowrap">
                      {t(buttonCall.upstairs ? "Upstairs" : "Downstairs")}
                    </span>
                  )}

                {/* Süre */}
                <span className="text-[9px] sm:text-[10px] font-mono opacity-90 whitespace-nowrap">
                  {timeAgo[uniqueKey] || "00:00"}
                </span>

                {/* Anlatılması istenen oyun */}
                {isGmCall && gameName && (
                  <span className="text-[9px] sm:text-[10px] font-semibold whitespace-nowrap max-w-[8rem] truncate">
                    {gameName}
                  </span>
                )}

                {/* Atanan kişi */}
                {isAssigned && (
                  <span className="text-[9px] sm:text-[10px] whitespace-nowrap opacity-90">
                    {isMine ? t("You") : assigneeName ?? "—"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (activeButtonCalls.length === 0) return null;

  return (
    <div
      key={buttonCalls?.length}
      className="flex flex-col w-full px-2 sm:px-0"
    >
      <div className="flex flex-col gap-1.5 sm:gap-2 mt-1.5 sm:mt-2">
        {groupedCalls?.gameMasterAndTable.length > 0 &&
          renderCallGroup(
            groupedCalls?.gameMasterAndTable,
            ButtonCallTypeEnum.GAMEMASTERCALL
          )}

        {groupedCalls?.order?.length > 0 &&
          renderCallGroup(groupedCalls?.order, ButtonCallTypeEnum.ORDERCALL)}

        {groupedCalls?.orderReady?.length > 0 &&
          renderCallGroup(
            groupedCalls?.orderReady,
            ButtonCallTypeEnum.ORDERREADYCALL
          )}
      </div>

      {callForActions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setCallForActions(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${t("Table")} ${callForActions.tableName}`}
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-4 text-lg font-semibold text-gray-800">
              {t("Table")} {callForActions.tableName}
            </h3>
            <div className="flex flex-col gap-2">
              {canTakeOver(callForActions) && (
                <button
                  onClick={() => {
                    claimButtonCall(callForActions._id);
                    setCallForActions(null);
                  }}
                  className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-700"
                >
                  {t("Take over")}
                </button>
              )}
              <button
                onClick={() => {
                  handleChipClose(callForActions);
                  setCallForActions(null);
                }}
                className="w-full rounded-lg bg-gray-100 px-4 py-3 font-medium text-gray-800 hover:bg-gray-200"
              >
                {t("Close call")}
              </button>
              <button
                onClick={() => setCallForActions(null)}
                className="w-full rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
              >
                {t("Cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {callToDecline && (
        <DeclineCallDialog
          tableName={callToDecline.tableName}
          onHandled={() => {
            handleChipClose(callToDecline);
            setCallToDecline(null);
          }}
          canNotKnowGame={
            callToDecline.type === ButtonCallTypeEnum.GAMEMASTERCALL
          }
          game={callToDecline.game}
          games={games ?? []}
          onCancel={() => setCallToDecline(null)}
          onDecline={(reason, note, game) => {
            // Declining to go on a break: same warning as the Busy button.
            if (reason === DeclineReasonEnum.BREAK && breakWarning) {
              setBreakDeclinePending(callToDecline);
              setCallToDecline(null);
              return;
            }
            const unknownGame =
              reason === DeclineReasonEnum.DOESNT_KNOW_GAME
                ? game ?? callToDecline.game
                : undefined;
            const declinedCall = callToDecline;
            declineButtonCall(
              { id: callToDecline._id, reason, note, game },
              {
                // The API's list of breaks was newer than ours: ask now.
                onError: (error) => {
                  const serverWarning = getServerBreakWarning(error);
                  if (!serverWarning) return;
                  setServerWarningText(
                    breakWarningTextFor(
                      serverWarning.warning,
                      serverWarning.othersOnBreak
                    )
                  );
                  setBreakDeclinePending(declinedCall);
                },
                onSuccess: () => {
                  if (!unknownGame || !knowsGame(me, unknownGame)) return;
                  setKnownGamePrompt({
                    type: UserGameUpdateType.REMOVE,
                    gameId: unknownGame,
                    gameName:
                      games?.find((g) => g._id === unknownGame)?.name ?? "",
                    learnDate: format(new Date(), "yyyy-MM-dd"),
                  });
                },
              }
            );
            setCallToDecline(null);
          }}
        />
      )}

      <KnownGamePrompt
        prompt={knownGamePrompt}
        close={() => setKnownGamePrompt(null)}
      />

      {breakDeclinePending && (
        <ConfirmationDialog
          isOpen={!!breakDeclinePending}
          close={() => {
            setBreakDeclinePending(null);
            setServerWarningText(null);
          }}
          confirm={() => {
            declineButtonCall({
              id: breakDeclinePending._id,
              reason: DeclineReasonEnum.BREAK,
              breakWarningConfirmed: true,
            });
            setBreakDeclinePending(null);
            setServerWarningText(null);
          }}
          title={t("Break Warning")}
          text={serverWarningText ?? breakWarningText}
        />
      )}
    </div>
  );
}
