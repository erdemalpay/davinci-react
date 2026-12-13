import { BreakWarning } from "../components/header/breakWarning";

// The API's answer when a break needs the "still take a break?" warning
// confirmed. It decides with its own, up to date, list of who is on a break,
// so the panel asks even when its own list is behind.
export const BREAK_WARNING_REQUIRED = "BREAK_WARNING_REQUIRED";

export type ServerBreakWarning = {
  warning: BreakWarning;
  othersOnBreak: string[];
};

export function getServerBreakWarning(
  error: unknown
): ServerBreakWarning | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data as
    | {
        code?: string;
        warning?: BreakWarning;
        othersOnBreak?: string[];
      }
    | undefined;
  if (data?.code !== BREAK_WARNING_REQUIRED) return null;
  return {
    warning: data.warning ?? "othersOnBreak",
    othersOnBreak: data.othersOnBreak ?? [],
  };
}
