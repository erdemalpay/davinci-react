import { ResponsiveCalendar } from "@nivo/calendar";
import { addDays, format, startOfYear } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaGamepad } from "react-icons/fa";
import { FaMoneyBill1Wave } from "react-icons/fa6";
import { GiMasterOfArms, GiStorkDelivery } from "react-icons/gi";
import { LuTimerOff } from "react-icons/lu";
import { MdOutlineFastfood, MdOutlineTimelapse, MdTimer } from "react-icons/md";
import { PiPersonArmsSpreadFill } from "react-icons/pi";
import { SiPointy } from "react-icons/si";
import { useNavigate } from "react-router-dom";
import { useFilterContext } from "../../context/Filter.context";
import { useOrderContext } from "../../context/Order.context";
import useIsSmallScreen from "../../hooks/useIsSmallScreen";
import {
  DateRangeKey,
  ShiftValue,
  VisitPageTabEnum,
  commonDateOptions,
} from "../../types";
import { dateRanges } from "../../utils/api/dateRanges";
import { useGetGames } from "../../utils/api/game";
import {
  useGetGameplayCountsByDate,
  useGetPersonalGameplayCreateData,
  useGetPersonalGameplayMentoredData,
} from "../../utils/api/gameplay";
import { useGetStoreLocations } from "../../utils/api/location";
import { useGetMiddlemanShares } from "../../utils/api/middleman";
import { useGetPersonalOrderDatas } from "../../utils/api/order/order";
import { useGetPersonalCollectionDatas } from "../../utils/api/order/orderCollection";
import { useGetUserShifts } from "../../utils/api/shift";
import { useGetStaffDailyCounts } from "../../utils/api/staffPerformance";
import { useGetUsers } from "../../utils/api/user";
import { useGetFilteredVisits } from "../../utils/api/visit";
import { formatAsLocalDate } from "../../utils/format";
import { getItem } from "../../utils/getItem";
import { StaffCountField } from "../../utils/staffPerformance";
import InfoCard from "../common/InfoCard";
import { QuickDateRangeFilter } from "../common/QuickDateRangeFilter";
import GenericTable from "../panelComponents/Tables/GenericTable";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { InputTypes } from "../panelComponents/shared/types";
import AttendanceCalendar from "./AttendanceCalendar";
import LateEarlySummary from "./LateEarlySummary";

type Props = {
  userId: string;
};

const GameMasterSummary = ({ userId }: Props) => {
  const { t } = useTranslation();
  const isSmallScreen = useIsSmallScreen();
  const personalOrderDatas = useGetPersonalOrderDatas();
  const navigate = useNavigate();
  const personalCollectionDatas = useGetPersonalCollectionDatas();
  const gameplayDatas = useGetPersonalGameplayCreateData();
  const gameplayMentoredDatas = useGetPersonalGameplayMentoredData();
  const [tableKey, setTableKey] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [fullTimeAttendance, setFullTimeAttendance] = useState(0);
  const [partTimeAttendance, setPartTimeAttendance] = useState(0);
  const [unknownAttendance, setUnknownAttendance] = useState(0);
  const [offShiftCoverageDays, setOffShiftCoverageDays] = useState(0);
  const [countedDates, setCountedDates] = useState<string[]>([]);
  const {
    setFilterVisitScheduleOverviewPanelFormElements,
    setShowVisitScheduleOverviewFilters,
    setVisitsActiveTab,
  } = useFilterContext();
  const users = useGetUsers();
  const games = useGetGames();
  const {
    filterPanelFormElements,
    setFilterPanelFormElements,
    initialFilterPanelFormElements,
  } = useOrderContext();
  const shifts = useGetUserShifts(
    filterPanelFormElements.after,
    filterPanelFormElements.before
  );
  const visits = useGetFilteredVisits(
    filterPanelFormElements.after,
    filterPanelFormElements.before,
    userId
  );
  const locations = useGetStoreLocations();
  const gameplayCountsByDate = useGetGameplayCountsByDate(userId);

  const attendancePoint = fullTimeAttendance + partTimeAttendance * 0.75;

  const middlemanShare = useGetMiddlemanShares(
    filterPanelFormElements.after,
    filterPanelFormElements.before
  )?.find((share) => share.user === userId);

  // The days the shift plan made them service staff, and the days they were
  // the middleman.
  const dutyDays = useMemo(() => {
    // "12 sa 5 dk", rounded down to the minute.
    const formatHoursMinutes = (seconds: number) => {
      const minutes = Math.floor(seconds / 60);
      const hours = Math.floor(minutes / 60);
      return hours > 0
        ? `${hours} ${t("h")} ${minutes % 60} ${t("min")}`
        : `${minutes} ${t("min")}`;
    };
    const daysWhere = (isOnDuty: (slot: ShiftValue) => boolean) =>
      [
        ...new Set(
          (shifts ?? [])
            .filter((day) => day.shifts?.some(isOnDuty))
            .map((day) => day.day)
        ),
      ].sort();
    return [
      {
        title: t("Days assigned as service staff"),
        dates: daysWhere((slot) => slot.chefUser === userId),
      },
      {
        title: t("Middleman days"),
        dates: middlemanShare?.dates ?? [],
        note: middlemanShare?.workedSeconds
          ? [
              t("MiddlemanTimeShare", {
                middleman: formatHoursMinutes(middlemanShare.seconds),
                worked: formatHoursMinutes(middlemanShare.workedSeconds),
                percent: Math.round(
                  (middlemanShare.seconds / middlemanShare.workedSeconds) * 100
                ),
              }),
              middlemanShare.gameWeight && middlemanShare.gameWeight > 1
                ? t("MiddlemanGameWeight", {
                    games: middlemanShare.knownGames,
                    weight: middlemanShare.gameWeight.toFixed(2),
                  })
                : undefined,
            ]
              .filter(Boolean)
              .join(" · ")
          : undefined,
      },
    ];
  }, [shifts, userId, t, middlemanShare]);

  // The averages take only what was done on the counted days: a day left out
  // of the averages leaves out its work too.
  const dailyCounts = useGetStaffDailyCounts(
    filterPanelFormElements.after,
    filterPanelFormElements.before || format(new Date(), "yyyy-MM-dd"),
    Number(filterPanelFormElements.location) || undefined,
    !!filterPanelFormElements.after
  );
  const countedTotal = (field: StaffCountField) =>
    dailyCounts
      .filter(
        (counts) => counts.user === userId && countedDates.includes(counts.date)
      )
      .reduce((sum, counts) => sum + (counts[field] ?? 0), 0);
  const dailyAverage = (field: StaffCountField) =>
    unknownAttendance === 0 && attendancePoint > 0
      ? (countedTotal(field) / attendancePoint).toFixed(2).replace(/\.?0+$/, "")
      : "";

  const allUserInfos = () => {
    const foundPersonalOrderDatas = personalOrderDatas?.find(
      (item) => item.user === userId
    );
    const foundGameplayData = gameplayDatas?.find(
      (gameplayData) => gameplayData.createdBy === userId
    );
    const foundPersonalCollectionData = personalCollectionDatas?.find(
      (data) => data.createdBy === userId
    );
    const foundGameplayMentoredData = gameplayMentoredDatas.find(
      (gameplayData) => gameplayData.mentoredBy === userId
    );
    const userLearnedGamesTotalPoints =
      getItem(userId, users)?.userGames?.reduce((acc, item) => {
        const foundGame = games?.find((game) => game._id === item.game);

        if (!foundGame?.narrationDurationPoint) return acc;

        const beforeFilter =
          !filterPanelFormElements.before ||
          item?.learnDate <= filterPanelFormElements.before;
        const afterFilter =
          !filterPanelFormElements.after ||
          item?.learnDate >= filterPanelFormElements.after;

        if (beforeFilter && afterFilter) {
          return acc + foundGame.narrationDurationPoint;
        }

        return acc;
      }, 0) || 0;
    return {
      createdByCount: foundPersonalOrderDatas?.createdByCount || 0,
      deliveredByCount: foundPersonalOrderDatas?.deliveredByCount || 0,
      gameplayCount: foundGameplayData?.gameplayCount || 0,
      collectionCount: foundPersonalCollectionData?.totalCollections || 0,
      mentoredGameplayCount: foundGameplayMentoredData?.gameplayCount || 0,
      mentoredGamesTotalPoints:
        foundGameplayMentoredData?.totalNarrationDurationPoint || 0,
      userLearnedGamesTotalPoints,
    };
  };
  const userInfoCards = [
    {
      icon: <MdTimer />,
      title: t("Days of Full-time Attendance"),
      value: fullTimeAttendance,
      color: "green",
    },
    {
      icon: <MdOutlineTimelapse />,
      title: t("Days of Part-time Attendance"),
      value: partTimeAttendance,
      color: "blue",
    },
    {
      icon: <LuTimerOff />,
      title: t("Unknown Attendance"),
      value: unknownAttendance,
      color: "red",
      ...(Number(unknownAttendance) > 0 && {
        onClick: () => {
          setFilterVisitScheduleOverviewPanelFormElements({
            date: "",
            after: filterPanelFormElements.after,
            before: filterPanelFormElements.before,
            user: userId,
            location: "",
          });
          setShowVisitScheduleOverviewFilters(true);
          setVisitsActiveTab(VisitPageTabEnum.VISITSCHEDULEOVERVIEW);
          navigate(`/visits`);
        },
      }),
    },
    {
      icon: <MdTimer />,
      title: t("Off-Shift Coverage Days"),
      value: offShiftCoverageDays,
      color: "orange",
    },

    {
      icon: <MdOutlineFastfood />,
      title: t("Order Created Count"),
      value: allUserInfos().createdByCount,
      isAverage: true,
      averageValue: dailyAverage("ordersCreated"),
      color: "purple",
    },
    {
      icon: <GiStorkDelivery />,
      title: t("Order Delivered Count"),
      value: allUserInfos().deliveredByCount,
      isAverage: true,
      averageValue: dailyAverage("ordersDelivered"),
      color: "green",
    },
    {
      icon: <FaGamepad />,
      title: t("Created Gameplay Count"),
      value: allUserInfos().gameplayCount,
      isAverage: true,
      averageValue: dailyAverage("gameplaysCreated"),
      color: "orange",
    },
    {
      icon: <PiPersonArmsSpreadFill />,
      title: t("Mentored Gameplay Count"),
      value: allUserInfos().mentoredGameplayCount,
      isAverage: true,
      averageValue: dailyAverage("gameplaysMentored"),
      color: "purple",
    },
    {
      icon: <FaMoneyBill1Wave />,
      title: t("Collection Count"),
      value: allUserInfos().collectionCount,
      isAverage: true,
      averageValue: dailyAverage("collections"),
      color: "red",
    },
    {
      icon: <SiPointy />,
      title: t("Learned Games Total Points"),
      value: allUserInfos().userLearnedGamesTotalPoints,
      isAverage: true,
      averageValue:
        unknownAttendance === 0 && fullTimeAttendance > 0
          ? (allUserInfos().userLearnedGamesTotalPoints / fullTimeAttendance)
              .toFixed(2)
              .replace(/\.?0+$/, "")
          : "",
      color: "pink",
    },
    {
      icon: <GiMasterOfArms />,
      title: t("Mentored Games Total Points"),
      value: allUserInfos().mentoredGamesTotalPoints,
      isAverage: true,
      averageValue: dailyAverage("gameplaysMentoredPoints"),
      color: "brown",
    },
  ];
  const filterPanelInputs = [
    {
      type: InputTypes.SELECT,
      formKey: "date",
      label: t("Date"),
      options: commonDateOptions.map((option) => {
        return {
          value: option.value,
          label: t(option.label),
        };
      }),
      placeholder: t("Date"),
      required: true,
      additionalOnChange: ({ value }: { value: string; label: string }) => {
        const dateRange = dateRanges[value as DateRangeKey];
        if (dateRange) {
          setFilterPanelFormElements({
            ...filterPanelFormElements,
            ...dateRange(),
          });
        }
      },
    },
    {
      type: InputTypes.DATE,
      formKey: "after",
      label: t("Start Date"),
      placeholder: t("Start Date"),
      required: true,
      isDatePicker: true,
      invalidateKeys: [{ key: "date", defaultValue: "" }],
      isOnClearActive: false,
    },
    {
      type: InputTypes.DATE,
      formKey: "before",
      label: t("End Date"),
      placeholder: t("End Date"),
      required: true,
      isDatePicker: true,
      invalidateKeys: [{ key: "date", defaultValue: "" }],
      isOnClearActive: false,
    },
  ];
  const allRows = () => {
    const foundUser = users?.find((user) => user._id === userId);
    if (!foundUser || !foundUser.userGames) {
      return [];
    }
    return foundUser.userGames.map((item) => {
      const foundGame = games?.find((game) => game._id === item.game);
      return {
        game: foundGame?.name,
        gameId: foundGame?._id,
        userName: foundUser.name,
        userId: foundUser._id,
        learnDate: item.learnDate,
      };
    });
  };
  const [rows, setRows] = useState(allRows());
  const columns = [
    { key: t("Game"), isSortable: true },
    { key: t("Learn Date"), isSortable: true },
  ];
  const rowKeys = [
    { key: "game" },
    {
      key: "learnDate",
      className: `min-w-32   `,
      node: (row: { learnDate: string }) => {
        return <p>{formatAsLocalDate(row.learnDate)}</p>;
      },
    },
  ];
  const filterPanel = {
    isFilterPanelActive: showFilters,
    inputs: filterPanelInputs,
    formElements: filterPanelFormElements,
    setFormElements: setFilterPanelFormElements,
    closeFilters: () => setShowFilters(false),
    isFilterPanelCoverTable: true,
    additionalFilterCleanFunction: () => {
      setFilterPanelFormElements(initialFilterPanelFormElements);
    },
  };
  const filters = [
    {
      label: t("Show Filters"),
      isUpperSide: true,
      node: <SwitchButton checked={showFilters} onChange={setShowFilters} />,
    },
  ];
  useEffect(() => {
    const filteredRows = allRows()?.filter((row) => {
      if (!row?.learnDate) {
        return false;
      }
      return (
        (filterPanelFormElements.before === "" ||
          row.learnDate <= filterPanelFormElements.before) &&
        (filterPanelFormElements.after === "" ||
          row.learnDate >= filterPanelFormElements.after)
      );
    });
    setRows(filteredRows);
    setTableKey((prev) => prev + 1);
  }, [
    personalOrderDatas,
    personalCollectionDatas,
    gameplayMentoredDatas,
    gameplayDatas,
    games,
    users,
    shifts,
    visits,
    locations,
    filterPanelFormElements.after,
    filterPanelFormElements.before,
    fullTimeAttendance,
    partTimeAttendance,
    unknownAttendance,
  ]);
  return (
    <div className="w-full flex flex-col gap-4">
      <div className="w-full flex justify-end">
        <QuickDateRangeFilter
          startDate={filterPanelFormElements.after}
          endDate={filterPanelFormElements.before}
          onChange={(start: string, end: string) => {
            const isReset = !start && !end;
            setFilterPanelFormElements({
              ...filterPanelFormElements,
              date: "",
              after: isReset ? initialFilterPanelFormElements.after : start,
              before: isReset ? "" : end,
            });
          }}
        />
      </div>
      <AttendanceCalendar
        visits={visits || []}
        shifts={shifts || []}
        locations={locations || []}
        userId={userId}
        onAttendanceChange={({
          fullTimeAttendance: ft,
          partTimeAttendance: pt,
          unknownAttendance: ua,
          offShiftCoverageDays: osc,
          countedDates: dates,
        }) => {
          setFullTimeAttendance(ft);
          setPartTimeAttendance(pt);
          setUnknownAttendance(ua);
          setOffShiftCoverageDays(osc);
          setCountedDates(dates);
        }}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dutyDays.map(({ title, dates, note }) => (
          <div
            key={title}
            className="border rounded-lg border-gray-200 bg-white p-4 flex flex-col gap-2"
          >
            <h3 className="font-semibold">
              {title} ({dates.length})
            </h3>
            {note && <span className="text-sm text-gray-500">{note}</span>}
            {dates.length === 0 ? (
              <span className="text-sm text-gray-500">–</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                {dates.map((date) => (
                  <span
                    key={date}
                    className="rounded bg-gray-100 px-2 py-1 text-sm"
                  >
                    {formatAsLocalDate(date)}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div
        key={tableKey}
        className="w-full grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="border p-2 rounded-lg border-gray-200 bg-white col-span-1">
          <GenericTable
            key={tableKey}
            columns={columns}
            filterPanel={filterPanel}
            filters={filters}
            rows={rows}
            rowKeys={rowKeys}
            title={t("Learned Games")}
            isActionsActive={false}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 col-span-2 h-fit">
          {userInfoCards.map((card, index) => (
            <InfoCard key={index} {...card} />
          ))}
        </div>
      </div>
      <LateEarlySummary
        visits={visits || []}
        shifts={shifts || []}
        userId={userId}
      />
      {gameplayCountsByDate?.data && gameplayCountsByDate?.data?.length > 0 && (
        <div className="border p-3 rounded-lg border-gray-200 bg-white w-full">
          <h3 className="text-base sm:text-lg font-semibold mb-2">
            {t("Gameplay Activity Calendar")}
          </h3>
          <div className="w-full overflow-x-scroll">
            <div
              style={{
                height: isSmallScreen ? "15rem" : "18rem",
                minWidth: isSmallScreen ? "60.25rem" : "100%",
              }}
            >
              <ResponsiveCalendar
                data={gameplayCountsByDate?.data}
                from={format(addDays(startOfYear(new Date()), 1), "yyyy-MM-dd")}
                to={format(new Date(), "yyyy-MM-dd")}
                emptyColor="#eeeeee"
                colors={["#61cdbb", "#97e3d5", "#e8c1a0", "#f47560"]}
                margin={
                  isSmallScreen
                    ? { top: 5, right: 5, bottom: 20, left: 25 }
                    : { top: 5, right: 10, bottom: 20, left: 30 }
                }
                yearSpacing={isSmallScreen ? 30 : 40}
                monthBorderColor="#ffffff"
                dayBorderWidth={isSmallScreen ? 0.5 : 1}
                dayBorderColor="#ffffff"
                monthSpacing={isSmallScreen ? 0.25 : 0.5}
                legends={[]}
              />
            </div>
          </div>
          {/* Custom Legend */}
          <div className="flex items-center justify-center gap-2 mt-2 text-xs sm:text-sm">
            <span className="text-gray-600">{t("Less")}</span>
            <div className="flex gap-1">
              <div
                className="w-3 h-3 sm:w-4 sm:h-4"
                style={{ backgroundColor: "#eeeeee" }}
              ></div>
              <div
                className="w-3 h-3 sm:w-4 sm:h-4"
                style={{ backgroundColor: "#61cdbb" }}
              ></div>
              <div
                className="w-3 h-3 sm:w-4 sm:h-4"
                style={{ backgroundColor: "#97e3d5" }}
              ></div>
              <div
                className="w-3 h-3 sm:w-4 sm:h-4"
                style={{ backgroundColor: "#e8c1a0" }}
              ></div>
              <div
                className="w-3 h-3 sm:w-4 sm:h-4"
                style={{ backgroundColor: "#f47560" }}
              ></div>
            </div>
            <span className="text-gray-600">{t("More")}</span>
          </div>
        </div>
      )}
    </div>
  );
};
export default GameMasterSummary;
