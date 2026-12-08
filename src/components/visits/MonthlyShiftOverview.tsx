import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { enUS, tr } from "date-fns/locale";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoChevronBack, IoChevronForward } from "react-icons/io5";
import { useLocationContext } from "../../context/Location.context";
import { LocationShiftType } from "../../types";
import { useGetStoreLocations } from "../../utils/api/location";
import { useGetShifts } from "../../utils/api/shift";
import { useGetUsersMinimal } from "../../utils/api/user";
import ButtonFilter from "../panelComponents/common/ButtonFilter";

const FALLBACK_COLOR = "#6B7280";

type DayPerson = {
  userId: string;
  start: number;
  isPartTime: boolean;
  // "14:10–00:10" for each shift the person has that day, shown on hover
  hours: string[];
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

// The whole month on one screen: each day lists who works, in the order they
// arrive, without hours (hover shows them). People on a part-time shift (by
// the location's shift definition, else by length) are shown as outlined names.
export default function MonthlyShiftOverview() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("tr") ? tr : enUS;
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const { selectedLocationId: globalLocationId } = useLocationContext();
  const locations = useGetStoreLocations();
  const [locationId, setLocationId] = useState<number>(globalLocationId);
  const users = useGetUsersMinimal();

  const gridStart = startOfWeek(month, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const shifts = useGetShifts(
    format(gridStart, "yyyy-MM-dd"),
    format(gridEnd, "yyyy-MM-dd"),
    locationId
  );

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

  // day -> people sorted by their earliest start that day
  const peopleByDay = useMemo(() => {
    const result = new Map<string, DayPerson[]>();
    for (const record of shifts ?? []) {
      if ((record.location ?? -1) !== locationId) continue;
      const byUser = new Map<string, DayPerson>();
      for (const slot of record.shifts ?? []) {
        const start = toMinutes(slot.shift);
        const isPartTime =
          definedSlots.get(`${slot.shift}-${slot.shiftEndHour ?? ""}`) ??
          isShortShift(slot.shift, slot.shiftEndHour);
        const hours = slot.shiftEndHour
          ? `${slot.shift}–${slot.shiftEndHour}`
          : slot.shift;
        for (const userId of slot.user ?? []) {
          const prev = byUser.get(userId);
          if (!prev) {
            byUser.set(userId, { userId, start, isPartTime, hours: [hours] });
          } else {
            prev.hours.push(hours);
            // A full-time slot on the same day makes it a full-time day.
            prev.isPartTime = prev.isPartTime && isPartTime;
            prev.start = Math.min(prev.start, start);
          }
        }
      }
      const people = Array.from(byUser.values())
        .filter((p) => userMap.has(p.userId))
        .sort(
          (a, b) =>
            a.start - b.start ||
            (userMap.get(a.userId)?.name ?? "").localeCompare(
              userMap.get(b.userId)?.name ?? "",
              "tr"
            )
        );
      result.set(record.day, people);
    }
    return result;
  }, [shifts, userMap, locationId, definedSlots]);

  const days: Date[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);
  const weekDayNames = days
    .slice(0, 7)
    .map((d) => format(d, "EEE", { locale }));
  const today = new Date();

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

      <div className="grid grid-cols-7 border-l border-t border-gray-200 text-xs">
        {weekDayNames.map((name) => (
          <div
            key={name}
            className="border-r border-b border-gray-200 bg-gray-50 py-1 text-center font-semibold capitalize"
          >
            {name}
          </div>
        ))}
        {days.map((day) => {
          const inMonth = isSameMonth(day, month);
          const people = peopleByDay.get(format(day, "yyyy-MM-dd")) ?? [];
          return (
            <div
              key={day.toISOString()}
              className={`border-r border-b border-gray-200 p-1 min-h-[4.5rem] ${
                !inMonth ? "bg-gray-50 opacity-50" : ""
              } ${isSameDay(day, today) ? "bg-yellow-50" : ""}`}
            >
              <div className="text-right text-[11px] font-semibold text-gray-500">
                {format(day, "d")}
              </div>
              <div className="flex flex-col gap-0.5">
                {people.map((person, idx) => {
                  const user = userMap.get(person.userId);
                  if (!user) return null;
                  const color = user.role?.color || FALLBACK_COLOR;
                  const isPartTime = person.isPartTime;
                  // a thin gap marks where a later arrival group starts
                  const newGroup =
                    idx > 0 && people[idx - 1].start !== person.start;
                  return (
                    <span
                      key={person.userId}
                      className={`truncate rounded px-1 leading-tight ${
                        newGroup ? "mt-1" : ""
                      } ${isPartTime ? "border-2 bg-white" : "text-white"}`}
                      style={
                        isPartTime
                          ? { borderColor: color, color }
                          : { backgroundColor: color }
                      }
                      title={`${user.name} · ${person.hours.join(", ")}`}
                    >
                      {user.name}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
