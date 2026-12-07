import { Checkbox, Chip, Tooltip } from "@material-tailwind/react";
import { format } from "date-fns";
import { useMemo, useState, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { BiCoffee } from "react-icons/bi";
import { FaConciergeBell, FaUserSlash } from "react-icons/fa";
import { GiPerspectiveDiceSixFacesRandom, GiRoundTable } from "react-icons/gi";
import { MdHourglassTop, MdStairs } from "react-icons/md";
import { toast } from "react-toastify";
import { useDataContext } from "../../context/Data.context";
import { useLocationContext } from "../../context/Location.context";
import { useUserContext } from "../../context/User.context";
import {
  Break,
  GameplayTime,
  Middleman,
  RoleEnum,
  Shift,
  Table,
  Visit,
  BreakTypeEnum,
  breakTypeOf,
  busyStateLabels,
} from "../../types";
import { useGetGameplayTimesByDate } from "../../utils/api/gameplaytime";
import { useGetUpstairsDuties } from "../../utils/api/upstairsDuty";
import {
  useGetMiddlemanByDate,
  useMiddlemanMutations,
} from "../../utils/api/middleman";
import { useGetShifts } from "../../utils/api/shift";
import { useManagerCheckInOutMutation } from "../../utils/api/visit";
import { getItem, getRefId } from "../../utils/getItem";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { InputWithLabelProps } from "../common/InputWithLabel";
import { ManagerCheckInDialog } from "./ManagerCheckInDialog";
import { lazyWithReload } from "../../utils/lazyWithReload";

// The QR scanner (zxing) loads only when it is opened.
const QrScannerModal = lazyWithReload(() =>
  import("./QrScannerModal").then((m) => ({ default: m.QrScannerModal }))
);

interface ActiveMentorListProps extends InputWithLabelProps {
  visits: Visit[];
  breaks?: Break[];
  tables?: Table[];
}
interface SeenUsers {
  [key: string]: boolean;
}

export function ActiveVisitList({
  name,
  label,
  visits,
  breaks = [],
  tables = [],
}: ActiveMentorListProps) {
  const { t } = useTranslation();
  const { users = [], panelSettings } = useDataContext();
  const { user } = useUserContext();
  const { selectedLocationId } = useLocationContext();
  const isDisabledCondition = panelSettings?.isVisitEntryDisabled;
  const isCurrentUserVisitDisabled = user?.isVisitDisabled === true;

  // Get active gameplay times and middleman sessions for today
  const todayDate = format(new Date(), "yyyy-MM-dd");
  const activeGameplayTimes = useGetGameplayTimesByDate(todayDate);
  const activeMiddlemen = useGetMiddlemanByDate(todayDate);
  const upstairsDuties = useGetUpstairsDuties(selectedLocationId, todayDate);
  const upstairsDutyUser = upstairsDuties?.find((d) => !d.finishHour)?.user;
  const todayShifts = useGetShifts(
    todayDate,
    todayDate,
    selectedLocationId
  ) as unknown as Shift[] | undefined;
  const { updateMiddleman } = useMiddlemanMutations();
  const { mutate: managerCheckInOut, isPending: isCheckingInOut } =
    useManagerCheckInOutMutation();
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  // Managers pick whom to check in or out.
  const [isManagerCheckInOpen, setIsManagerCheckInOpen] = useState(false);
  const [openTooltipUser, setOpenTooltipUser] = useState<string | null>(null);
  const isManager = user?.role?._id === RoleEnum.MANAGER;
  const [middlemanToEnd, setMiddlemanToEnd] = useState<Middleman | null>(null);

  const canEndOthersMiddleman = useMemo(() => {
    if (!user) return false;
    return (
      user.role._id === RoleEnum.MANAGER ||
      user.role._id === RoleEnum.GAMEMANAGER
    );
  }, [user]);

  // Manager ve Kasa QR okutmadan direkt giriş/çıkış yapabilir
  const isManagerOrKasa =
    user?.role?._id === RoleEnum.MANAGER ||
    user?.role?._id === RoleEnum.COUNTER;

  function toggleVisitAsManager(targetUser?: string) {
    if (!selectedLocationId || isCheckingInOut) return;
    managerCheckInOut(
      { location: selectedLocationId, user: targetUser },
      {
        onSuccess: (data) => {
          toast.success(
            data.action === "entry"
              ? t("Check-in successful")
              : t("Check-out successful")
          );
        },
      }
    );
  }

  function handleChipClose(userId: string) {
    if (!isUserActive(userId)) {
      return;
    }
    if (isManagerOrKasa) {
      toggleVisitAsManager(userId);
      return;
    }
    setIsScannerOpen(true);
  }

  function handleCheckboxChange() {
    if (isDisabledCondition || isCurrentUserVisitDisabled) {
      return;
    }
    if (isManager) {
      setIsManagerCheckInOpen(true);
      return;
    }
    if (isManagerOrKasa) {
      toggleVisitAsManager();
      return;
    }
    setIsScannerOpen(true);
  }
  const isUserActive = (userId: string) => {
    if (getItem(userId, users)?.isVisitDisabled) {
      return true;
    }
    return visits
      .filter((visit) => visit.user === userId)
      .some((visit) => !visit?.finishHour);
  };

  const isUserOnBreak = (userId: string) => {
    if (!breaks || breaks.length === 0) return null;
    return breaks.find(
      (breakItem) =>
        (typeof breakItem.user === "string"
          ? breakItem.user
          : breakItem.user._id) === userId &&
        breakItem.location === selectedLocationId &&
        !breakItem.finishHour
    );
  };

  const isUserInGameplayTime = (userId: string): GameplayTime | null => {
    if (!activeGameplayTimes || activeGameplayTimes.length === 0) return null;
    return (
      activeGameplayTimes.find(
        (gameplayTime) =>
          (typeof gameplayTime.user === "string"
            ? gameplayTime.user
            : gameplayTime.user._id) === userId &&
          (typeof gameplayTime.location === "number"
            ? gameplayTime.location
            : gameplayTime.location._id) === selectedLocationId &&
          !gameplayTime.finishHour
      ) || null
    );
  };

  const isUserChef = (userId: string): boolean => {
    if (!todayShifts || todayShifts.length === 0) return false;
    return todayShifts.some((day) =>
      day?.shifts?.some((s) => s.chefUser === userId)
    );
  };

  const isUserOutsideOperation = (userId: string): boolean => {
    if (!todayShifts || todayShifts.length === 0) return false;
    return todayShifts.some((day) =>
      day?.shifts?.some((s) => s.outsideOperationUsers?.includes(userId))
    );
  };

  const isUserMiddleman = (userId: string): Middleman | null => {
    if (!activeMiddlemen || activeMiddlemen.length === 0) return null;
    return (
      activeMiddlemen.find(
        (m) =>
          getRefId(m.user) === userId &&
          m.location === selectedLocationId &&
          !m.finishHour
      ) || null
    );
  };
  const uniqueVisits = visits.reduce(
    (acc: { unique: typeof visits; seenUsers: SeenUsers }, visit) => {
      acc.seenUsers = acc.seenUsers || {}; // Initialize if not already initialized
      if (visit?.user && !acc.seenUsers[visit.user]) {
        acc.seenUsers[visit.user] = true; // Mark this user as seen
        acc.unique.push(visit);
      }
      return acc;
    },
    { unique: [], seenUsers: {} }
  ).unique;

  users.forEach((listedUser) => {
    if (
      listedUser.isVisitDisabled &&
      !uniqueVisits.some((visit) => visit.user === listedUser._id)
    ) {
      uniqueVisits.push({
        user: listedUser._id,
        location: selectedLocationId,
        date: todayDate,
        startHour: "00:00",
      } as Visit);
    }
  });

  const isCurrentUserCheckedIn = user?._id ? isUserActive(user._id) : false;

  const getVisitBadgePriority = (visit: Visit) => {
    const userBreak = isUserOnBreak(visit.user);
    const userInGameplayTime = isUserInGameplayTime(visit.user);
    const userMiddleman = isUserMiddleman(visit.user);
    const userOutsideOperation = isUserOutsideOperation(visit.user);
    const userChef = isUserChef(visit.user);
    const userActive = isUserActive(visit.user);
    const userUpstairsDuty = visit.user === upstairsDutyUser;

    if (userActive) {
      if (
        !userBreak &&
        !userInGameplayTime &&
        !userMiddleman &&
        !userOutsideOperation
      ) {
        // The free upstairs duty right after the other free people.
        return userChef ? 1 : userUpstairsDuty ? 2.5 : 2;
      }
      if (userInGameplayTime) return 3;
      if (userBreak) return 4;
      if (userMiddleman) return 5;
      if (userOutsideOperation) return 6;
    }
    return 7;
  };

  const sortedVisits = useMemo(() => {
    return [...uniqueVisits].sort((a, b) => {
      return getVisitBadgePriority(a) - getVisitBadgePriority(b);
    });
  }, [uniqueVisits, breaks, activeGameplayTimes, activeMiddlemen, todayShifts]);

  if (middlemanToEnd) {
    const userRef = middlemanToEnd.user;
    const middlemanUserName =
      (typeof userRef === "object" &&
        userRef !== null &&
        "name" in userRef &&
        (userRef as { name?: string }).name) ||
      getItem(getRefId(userRef), users)?.name ||
      t("Someone");
    return (
      <ConfirmationDialog
        isOpen
        close={() => setMiddlemanToEnd(null)}
        confirm={() => {
          if (!middlemanToEnd) return;
          updateMiddleman({
            id: middlemanToEnd._id,
            updates: { finishHour: format(new Date(), "HH:mm") },
          });
          toast.success(t("Middleman ended"));
          setMiddlemanToEnd(null);
        }}
        title={t("End Middleman")}
        text={t("Do you want to end middleman session for {{name}}?", {
          name: middlemanUserName,
        })}
      />
    );
  }

  return (
    <div className="flex flex-col w-full">
      {!isDisabledCondition && !isCurrentUserVisitDisabled && (
        <div className="flex flex-row w-full items-center gap-3">
          <Checkbox
            checked={isCurrentUserCheckedIn}
            onChange={() => handleCheckboxChange()}
            disabled={isDisabledCondition}
            label={label}
            className="hover:before:opacity-0"
            containerProps={{
              className: "p-0",
            }}
            labelProps={{
              className:
                "cursor-default select-none text-black font-normal ml-2",
            }}
            crossOrigin={undefined}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2 mt-2 justify-start items-center ">
        {sortedVisits.map((visit) => {
          const userOnVisit = getItem(visit?.user, users);
          if (!userOnVisit) {
            return null;
          }

          const userBreak = isUserOnBreak(visit.user);
          const userGameplayTime = isUserInGameplayTime(visit.user);
          const userMiddleman = isUserMiddleman(visit.user);
          const userOutsideOperation = isUserOutsideOperation(visit.user);
          const userChef = isUserChef(visit.user);
          const userName = userOnVisit.name ?? "";
          // A break or another busy state (recommending a game, ...).
          const busyType = userBreak ? breakTypeOf(userBreak) : undefined;
          const isBusyNotBreak =
            busyType !== undefined && busyType !== BreakTypeEnum.BREAK;
          const busyLabel =
            busyType === undefined
              ? ""
              : busyType === BreakTypeEnum.OTHER && userBreak?.note
              ? `${t(busyStateLabels[busyType])}: ${userBreak.note}`
              : t(busyStateLabels[busyType]);
          const userRole = userOnVisit.role?.name ?? "";
          const isUpstairsDuty = visit.user === upstairsDutyUser;

          // Build tooltip content based on user status
          let tooltipContent = userRole;
          if (userBreak) {
            tooltipContent = `${userRole}  •  ${
              isBusyNotBreak ? busyLabel : t("On Break")
            }`;
          } else if (userGameplayTime) {
            tooltipContent = `${userRole}  •  ${t("In Gameplay")}`;
          } else if (userMiddleman) {
            tooltipContent = `${userRole}  •  ${t("Middleman")}`;
          } else if (userOutsideOperation) {
            tooltipContent = `${userRole}  •  ${t("Outside Operation")}`;
          } else if (userChef) {
            tooltipContent = `${userRole}  •  ${t("Service Staff")}`;
          }
          if (isUpstairsDuty) {
            tooltipContent += `  •  ${t("Upstairs duty")}`;
          }

          const getChipValue = () => {
            if (isBusyNotBreak) {
              return (
                <span className="flex items-center gap-1">
                  <MdHourglassTop className="text-sm" />
                  {userName}
                </span>
              );
            }
            if (userBreak) {
              return (
                <span className="flex items-center gap-1">
                  <BiCoffee className="text-sm" />
                  {userName}
                </span>
              );
            }
            if (userGameplayTime) {
              const tableId = getRefId(userGameplayTime.table);
              const table = getItem(tableId, tables);
              const tableName = table?.name || `${t("Table")} ${tableId}`;
              return (
                <span className="flex items-center gap-1">
                  {userName}
                  <GiPerspectiveDiceSixFacesRandom className="text-sm" />
                  {tableName}
                </span>
              );
            }
            if (userMiddleman) {
              return (
                <span className="flex items-center gap-1">
                  <GiRoundTable className="text-sm" />
                  {userName}
                </span>
              );
            }
            if (userOutsideOperation) {
              return (
                <span className="flex items-center gap-1">
                  <FaUserSlash className="text-sm" />
                  {userName}
                </span>
              );
            }
            if (userChef) {
              return (
                <span className="flex items-center gap-1">
                  <FaConciergeBell className="text-sm" />
                  {userName}
                </span>
              );
            }
            return userName;
          };

          // The upstairs duty goes on while explaining a game or on a
          // break, so its icon stays next to any other state.
          const chipValue = isUpstairsDuty ? (
            <span className="flex items-center gap-1">
              <MdStairs className="text-sm" />
              {getChipValue()}
            </span>
          ) : (
            getChipValue()
          );

          const getChipBackgroundColor = () => {
            if (userGameplayTime) {
              return "#F97316";
            } else if (isBusyNotBreak) {
              return "#B45309";
            } else if (userBreak) {
              return "#255691";
            } else if (userMiddleman) {
              return "#0D9488";
            } else if (userOutsideOperation) {
              return "#DC2626";
            } else if (userChef) {
              return "#9333EA";
            } else if (isUpstairsDuty) {
              return "#4F46E5";
            } else return "#288809";
          };

          const canClickToEndMiddleman =
            canEndOthersMiddleman &&
            !!userMiddleman &&
            visit.user !== user?._id;

          return (
            <Tooltip
              key={visit?.user}
              // Why someone is busy shows only when their chip is tapped.
              {...(isBusyNotBreak && {
                open: openTooltipUser === visit.user,
                handler: (isOpen: boolean) =>
                  setOpenTooltipUser(isOpen ? visit.user : null),
              })}
              content={
                canClickToEndMiddleman
                  ? `${tooltipContent} — ${t("Click to end middleman")}`
                  : tooltipContent
              }
            >
              <div
                onClick={
                  canClickToEndMiddleman && userMiddleman
                    ? () => setMiddlemanToEnd(userMiddleman)
                    : isBusyNotBreak
                    ? () =>
                        setOpenTooltipUser((current) =>
                          current === visit.user ? null : visit.user
                        )
                    : undefined
                }
                className={
                  canClickToEndMiddleman || isBusyNotBreak
                    ? "cursor-pointer"
                    : undefined
                }
              >
                <Chip
                  value={chipValue}
                  style={{
                    backgroundColor: isUserActive(visit.user)
                      ? getChipBackgroundColor()
                      : "gray",
                    height: "fit-content",
                  }}
                  color="gray"
                  {...(!isDisabledCondition &&
                  isUserActive(visit.user) &&
                  !userOnVisit.isVisitDisabled &&
                  (visit.user === user?._id || isManager)
                    ? { onClose: () => handleChipClose(visit.user) }
                    : {})}
                />
              </div>
            </Tooltip>
          );
        })}
      </div>
      {isScannerOpen && (
        <Suspense fallback={null}>
          <QrScannerModal
            isOpen={isScannerOpen}
            close={() => setIsScannerOpen(false)}
          />
        </Suspense>
      )}
      {isManagerCheckInOpen && user && (
        <ManagerCheckInDialog
          users={users}
          currentUserId={user._id}
          isInCafe={isUserActive}
          onConfirm={(userId) => {
            setIsManagerCheckInOpen(false);
            toggleVisitAsManager(userId);
          }}
          onCancel={() => setIsManagerCheckInOpen(false)}
        />
      )}
    </div>
  );
}
