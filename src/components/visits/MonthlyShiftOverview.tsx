import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  startOfMonth,
  subMonths,
} from "date-fns";
import { enUS, tr } from "date-fns/locale";
import { Fragment, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoChevronBack, IoChevronForward } from "react-icons/io5";
import { useLocationContext } from "../../context/Location.context";
import { LocationShiftType, RoleEnum } from "../../types";
import { useGetStoreLocations } from "../../utils/api/location";
import { useGetShifts } from "../../utils/api/shift";
import {
  useGetStaffLeaves,
  useGetStaffLeaveTypes,
} from "../../utils/api/staffLeave";
import { useGetUsersMinimal } from "../../utils/api/user";
import ButtonFilter from "../panelComponents/common/ButtonFilter";

const FALLBACK_COLOR = "#6B7280";

// Role groups top to bottom; any other role comes after these, by id.
const ROLE_ORDER: number[] = [
  RoleEnum.GAMEMASTER,
  RoleEnum.GAMEMANAGER,
  RoleEnum.BARCHEF,
  RoleEnum.BARISTA,
  RoleEnum.SERVICE,
];

// Roles shown inside another role's group: game managers work the floor as
// game masters, the bar chef works as a barista (except outside-operation
// days, which are shown but not counted).
const GROUP_AS: Record<number, number> = {
  [RoleEnum.GAMEMANAGER]: RoleEnum.GAMEMASTER,
  [RoleEnum.BARCHEF]: RoleEnum.BARISTA,
};

type DayEntry = {
  isPartTime: boolean;
  // every shift that day is outside operation: shown, not counted
  isOutside: boolean;
  // "14:10–00:10" for each shift the person has that day, shown on hover
  hours: string[];
};

type DayLeave = {
  typeId: number;
  note?: string;
};

type PersonRow = {
  userId: string;
  name: string;
  days: Map<string, DayEntry>;
  full: number;
  part: number;
  outside: number;
  // staff calendar records (kafe dışı etkinlik, izin, rapor...) per day
  leaves: Map<string, DayLeave>;
  leaveCounts: Map<number, number>;
};

type RoleGroup = {
  roleId: number;
  name: string;
  color: string;
  people: PersonRow[];
};

const toMinutes = (hour: string) => {
  const [h, m] = hour.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

// Defined full-time shifts are 9-10 hours, part-time ones 4-6.
const PART_TIME_MAX_MINUTES = 7 * 60;

// For a shift with no definition (deleted or changed since): shorter than
// 7 hours counts as part-time. An end before the start is past midnight.
const isShortShift = (start: string, end?: string) => {
  if (!end) return false;
  const length = (toMinutes(end) - toMinutes(start) + 24 * 60) % (24 * 60);
  return length > 0 && length < PART_TIME_MAX_MINUTES;
};

const roleRank = (roleId: number) => {
  const idx = ROLE_ORDER.indexOf(roleId);
  return idx === -1 ? ROLE_ORDER.length + roleId : idx;
};

// The month as a roster: one row per person (grouped by role), one column per
// day. A filled box is a full-time shift, an outlined box a part-time one;
// hover shows the hours. Each role's header row shows how many of them work
// that day as "full+part".
export default function MonthlyShiftOverview() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("tr") ? tr : enUS;
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const { selectedLocationId: globalLocationId } = useLocationContext();
  const locations = useGetStoreLocations();
  const [locationId, setLocationId] = useState<number>(globalLocationId);
  const users = useGetUsersMinimal();
  const leaveTypes = useGetStaffLeaveTypes();

  const monthEnd = endOfMonth(month);
  const shifts = useGetShifts(
    format(month, "yyyy-MM-dd"),
    format(monthEnd, "yyyy-MM-dd"),
    locationId
  );

  const staffLeaves = useGetStaffLeaves(
    format(month, "yyyy-MM-dd"),
    format(monthEnd, "yyyy-MM-dd")
  );
  const leaveTypeMap = useMemo(
    () => new Map((leaveTypes ?? []).map((lt) => [lt._id, lt])),
    [leaveTypes]
  );

  const days = useMemo(() => {
    const list: Date[] = [];
    for (let d = month; d <= monthEnd; d = addDays(d, 1)) list.push(d);
    return list;
  }, [month, monthEnd]);

  const userMap = useMemo(
    () => new Map((users ?? []).map((u) => [u._id, u])),
    [users]
  );

  // Shift start+end -> part-time or not, from the location's shift definitions.
  const definedSlots = useMemo(() => {
    const location = locations.find((l) => l._id === locationId);
    return new Map(
      (location?.shifts ?? []).map((s) => [
        `${s.shift}-${s.shiftEndHour ?? ""}`,
        s.type === LocationShiftType.PARTTIME,
      ])
    );
  }, [locations, locationId]);

  const groups = useMemo(() => {
    const rows = new Map<string, PersonRow>();
    const getRow = (userId: string) => {
      const user = userMap.get(userId);
      if (!user) return undefined;
      let row = rows.get(userId);
      if (!row) {
        row = {
          userId,
          name: user.name,
          days: new Map(),
          full: 0,
          part: 0,
          outside: 0,
          leaves: new Map(),
          leaveCounts: new Map(),
        };
        rows.set(userId, row);
      }
      return row;
    };
    for (const record of shifts ?? []) {
      if ((record.location ?? -1) !== locationId) continue;
      for (const slot of record.shifts ?? []) {
        const isPartTime =
          definedSlots.get(`${slot.shift}-${slot.shiftEndHour ?? ""}`) ??
          isShortShift(slot.shift, slot.shiftEndHour);
        const outsideUsers = slot.outsideOperationUsers ?? [];
        const hours = slot.shiftEndHour
          ? `${slot.shift}–${slot.shiftEndHour}`
          : slot.shift;
        for (const userId of slot.user ?? []) {
          const row = getRow(userId);
          if (!row) continue;
          const isOutside = outsideUsers.includes(userId);
          const prev = row.days.get(record.day);
          if (!prev) {
            row.days.set(record.day, { isPartTime, isOutside, hours: [hours] });
          } else {
            prev.hours.push(hours);
            // A full-time slot on the same day makes it a full-time day.
            prev.isPartTime = prev.isPartTime && isPartTime;
            prev.isOutside = prev.isOutside && isOutside;
          }
        }
      }
    }

    // Calendar records are per person, not per location: shown on every
    // location, never counted in the day's staff numbers.
    const monthKeys = new Set(days.map((d) => format(d, "yyyy-MM-dd")));
    for (const leave of staffLeaves ?? []) {
      const row = getRow(leave.user);
      if (!row) continue;
      for (
        let d = new Date(`${leave.startDate}T00:00:00`);
        format(d, "yyyy-MM-dd") <= leave.endDate;
        d = addDays(d, 1)
      ) {
        const key = format(d, "yyyy-MM-dd");
        if (!monthKeys.has(key)) continue;
        row.leaves.set(key, {
          typeId: leave.type,
          note: leave.notes?.find((n) => n.date === key)?.text,
        });
        row.leaveCounts.set(
          leave.type,
          (row.leaveCounts.get(leave.type) ?? 0) + 1
        );
      }
    }

    const roleInfo = new Map<number, { name: string; color: string }>();
    for (const u of users ?? []) {
      if (u.role && !roleInfo.has(u.role._id)) {
        roleInfo.set(u.role._id, {
          name: u.role.name,
          color: u.role.color || FALLBACK_COLOR,
        });
      }
    }
    const byRole = new Map<number, RoleGroup>();
    for (const row of rows.values()) {
      row.days.forEach((entry) => {
        if (entry.isOutside) row.outside += 1;
        else if (entry.isPartTime) row.part += 1;
        else row.full += 1;
      });
      const ownRoleId = userMap.get(row.userId)?.role?._id ?? 0;
      const roleId = GROUP_AS[ownRoleId] ?? ownRoleId;
      let group = byRole.get(roleId);
      if (!group) {
        const info = roleInfo.get(roleId);
        group = {
          roleId,
          name: info?.name ?? "-",
          color: info?.color ?? FALLBACK_COLOR,
          people: [],
        };
        byRole.set(roleId, group);
      }
      group.people.push(row);
    }
    const result = Array.from(byRole.values()).sort(
      (a, b) => roleRank(a.roleId) - roleRank(b.roleId)
    );
    for (const group of result) {
      group.people.sort(
        (a, b) =>
          b.full + b.part - (a.full + a.part) ||
          a.name.localeCompare(b.name, "tr")
      );
    }
    return result;
  }, [shifts, staffLeaves, days, users, userMap, locationId, definedSlots]);

  // leave types used this month, for the legend
  const usedLeaveTypes = useMemo(() => {
    const ids = new Set<number>();
    for (const group of groups) {
      for (const person of group.people) {
        person.leaveCounts.forEach((_, id) => ids.add(id));
      }
    }
    return Array.from(ids)
      .map((id) => leaveTypeMap.get(id))
      .filter((lt): lt is NonNullable<typeof lt> => !!lt);
  }, [groups, leaveTypeMap]);

  const today = new Date();
  const dayKeys = days.map((d) => format(d, "yyyy-MM-dd"));
  const isWeekend = (d: Date) => getDay(d) === 0 || getDay(d) === 6;
  const isMonday = (d: Date) => getDay(d) === 1;

  const columnClass = (d: Date, idx: number) =>
    [
      "border-b border-gray-200 text-center",
      idx > 0 && isMonday(d) ? "border-l-2 border-l-gray-400" : "border-l",
      isSameDay(d, today) ? "bg-yellow-50" : isWeekend(d) ? "bg-gray-50" : "",
    ].join(" ");

  return (
    <div className="w-[98%] mx-auto my-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            className="p-2 rounded hover:bg-gray-100"
            onClick={() => setMonth((m) => subMonths(m, 1))}
            aria-label={t("Previous")}
          >
            <IoChevronBack />
          </button>
          <h2 className="text-lg font-semibold min-w-[10rem] text-center capitalize">
            {format(month, "LLLL yyyy", { locale })}
          </h2>
          <button
            className="p-2 rounded hover:bg-gray-100"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            aria-label={t("Next")}
          >
            <IoChevronForward />
          </button>
        </div>
        <div className="flex items-center gap-4 text-xs text-gray-600">
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm bg-gray-600" />
            {t("Full Time")}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm border-2 border-gray-600 bg-white" />
            {t("Part Time")}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm border-2 border-dashed border-gray-400 bg-gray-100" />
            {t("Outside operation")}
          </span>
          {usedLeaveTypes.map((lt) => (
            <span key={lt._id} className="flex items-center gap-1">
              <span
                className="inline-block w-3 h-3 rounded-full"
                style={{
                  backgroundColor: lt.backgroundColor || FALLBACK_COLOR,
                }}
              />
              {lt.name}
            </span>
          ))}
        </div>
        <div className="flex gap-2 flex-wrap">
          {locations.map((location) => (
            <ButtonFilter
              key={location._id}
              buttonName={location.name}
              onclick={() => setLocationId(location._id)}
              backgroundColor={location.backgroundColor}
              isActive={locationId === location._id}
            />
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border border-gray-200 rounded">
        <table className="w-full border-collapse text-xs min-w-[56rem]">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-white border-b border-gray-200 px-2 py-1 text-left w-28" />
              {days.map((d, idx) => (
                <th
                  key={dayKeys[idx]}
                  className={`${columnClass(d, idx)} py-1 font-normal`}
                >
                  <div className="font-semibold text-gray-800">
                    {format(d, "d")}
                  </div>
                  <div className="text-[10px] text-gray-500 capitalize">
                    {format(d, "EEEEEE", { locale })}
                  </div>
                </th>
              ))}
              <th className="border-b border-l border-gray-200 px-2 text-gray-500 font-normal">
                {t("Total")}
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.roleId}>
                <tr className="bg-gray-100">
                  <td className="sticky left-0 z-10 bg-gray-100 border-b border-gray-200 px-2 py-1 font-semibold">
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                      style={{ backgroundColor: group.color }}
                    />
                    {group.name}
                  </td>
                  {days.map((d, idx) => {
                    let full = 0;
                    let part = 0;
                    for (const person of group.people) {
                      const entry = person.days.get(dayKeys[idx]);
                      if (!entry || entry.isOutside) continue;
                      if (entry.isPartTime) part += 1;
                      else full += 1;
                    }
                    return (
                      <td
                        key={dayKeys[idx]}
                        className={`${columnClass(
                          d,
                          idx
                        )} bg-gray-100 text-[10px] font-semibold text-gray-600 whitespace-nowrap`}
                      >
                        {full + part === 0
                          ? ""
                          : part > 0
                          ? `${full}+${part}`
                          : full}
                      </td>
                    );
                  })}
                  <td className="border-b border-l border-gray-200 bg-gray-100" />
                </tr>
                {group.people.map((person) => (
                  <tr key={person.userId} className="hover:bg-blue-50/40">
                    <td className="sticky left-0 z-10 bg-white border-b border-gray-200 px-2 py-0.5 truncate max-w-[7rem]">
                      {person.name}
                    </td>
                    {days.map((d, idx) => {
                      const entry = person.days.get(dayKeys[idx]);
                      const leave = person.leaves.get(dayKeys[idx]);
                      const leaveType = leave
                        ? leaveTypeMap.get(leave.typeId)
                        : undefined;
                      const details = [
                        entry?.hours.join(", "),
                        leave &&
                          [leaveType?.name, leave.note]
                            .filter(Boolean)
                            .join(": "),
                      ].filter(Boolean);
                      return (
                        <td
                          key={dayKeys[idx]}
                          className={`${columnClass(d, idx)} py-0.5`}
                          title={
                            details.length
                              ? `${person.name} · ${format(d, "d MMM", {
                                  locale,
                                })} · ${details.join(" · ")}`
                              : undefined
                          }
                        >
                          <div className="flex items-center justify-center gap-0.5">
                            {leave && (
                              <span
                                className="block w-4 h-4 rounded-full"
                                style={{
                                  backgroundColor:
                                    leaveType?.backgroundColor ||
                                    FALLBACK_COLOR,
                                }}
                              />
                            )}
                            {entry &&
                              (entry.isOutside ? (
                                <span className="block w-4 h-4 rounded-sm border-2 border-dashed border-gray-400 bg-gray-100" />
                              ) : (
                                <span
                                  className={`block w-4 h-4 rounded-sm ${
                                    entry.isPartTime ? "border-2 bg-white" : ""
                                  }`}
                                  style={
                                    entry.isPartTime
                                      ? { borderColor: group.color }
                                      : { backgroundColor: group.color }
                                  }
                                />
                              ))}
                          </div>
                        </td>
                      );
                    })}
                    <td className="border-b border-l border-gray-200 px-2 text-center whitespace-nowrap text-gray-700">
                      {person.full + person.part}
                      {person.part > 0 && (
                        <span className="text-gray-400">
                          {" "}
                          ({person.part} {t("Part Time").toLowerCase()})
                        </span>
                      )}
                      {person.outside > 0 && (
                        <span className="text-gray-400">
                          {" "}
                          (+{person.outside}{" "}
                          {t("Outside operation").toLowerCase()})
                        </span>
                      )}
                      {Array.from(person.leaveCounts).map(([typeId, count]) => (
                        <span key={typeId} className="text-gray-400">
                          {" "}
                          (+{count} {leaveTypeMap.get(typeId)?.name ?? ""})
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
