import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { TFunction } from "i18next";
import { Visit, VisitSource } from "../types";

export function formatAsLocalDate(dateString: string) {
  const date = new Date(dateString);
  const offset = date.getTimezoneOffset();
  const adjustedDate = new Date(date.getTime() + offset * 60 * 1000);
  return format(adjustedDate, "dd/MM/yyyy");
}

// "dd/MM/yyyy" -> yyyyMMdd number, so table columns showing that format can
// sort chronologically instead of alphabetically. Empty input stays empty.
export function localDateSortValue(formatted?: string): number | "" {
  if (!formatted) return "";
  const [day, month, year] = formatted.split("/");
  return Number(`${year}${month}${day}`);
}

export function convertDateFormat(dateStr: string) {
  const parts = dateStr.split("-"); // Split the date by '-'
  return `${parts[2]}-${parts[1]}-${parts[0]}`; // Reformat to 'YYYY-MM-DD'
}

export function formatDateInTurkey(dateStr: Date) {
  const timeZone = "Europe/Istanbul";
  const zonedDate = toZonedTime(dateStr, timeZone);
  return format(zonedDate, "yyyy-MM-dd");
}

export function toIstDate(date: Date | string): Date {
  return toZonedTime(date, "Europe/Istanbul");
}

export function formatPercentage(value: number): string {
  return (value ?? 0).toFixed(2).replace(/\.?0*$/, "") + "%";
}

export function formatCurrency(value: number): string {
  return (value ?? 0)
    .toFixed(2)
    .replace(".", ",")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function getFirstDayOfCurrentMonth() {
  const now = new Date(); // Gets the current date and time
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  // Formatting the date in 'yyyy-mm-dd' format
  const formattedDate = firstDay.toISOString().slice(0, 10);
  return formattedDate;
}

// The nightly job closes forgotten visits with the shift end, so the hour alone looks like a real check-out
export function formatVisitFinishHour(
  visit: Pick<Visit, "finishHour" | "visitFinishSource">,
  t: TFunction
) {
  if (!visit.finishHour) return "";
  return visit.visitFinishSource === VisitSource.AUTO
    ? `${visit.finishHour} (${t("Forgot to check out")})`
    : visit.finishHour;
}
