// The daily break allowance warns once this many minutes are left.
const BREAK_ALLOWANCE_WARNING_MINUTES = 10;

type BreakAllowanceWarning = "runningOut" | "usedUp";

// Minutes left of the daily break allowance (negative once it is exceeded)
// and the warning to show for it, if any.
// - runningOut: 10 minutes or less left.
// - usedUp: nothing left.
export function getBreakAllowance(
  limitMinutes: number,
  usedMinutes: number,
  currentBreakMinutes: number
): { remainingMinutes: number; warning: BreakAllowanceWarning | null } {
  const remainingMinutes = limitMinutes - usedMinutes - currentBreakMinutes;
  const warning =
    remainingMinutes <= 0
      ? "usedUp"
      : remainingMinutes <= BREAK_ALLOWANCE_WARNING_MINUTES
      ? "runningOut"
      : null;
  return { remainingMinutes, warning };
}
