import { describe, expect, it } from "vitest";
import { getBreakAllowance } from "./breakAllowance";

describe("getBreakAllowance", () => {
  it.each([
    // [used today, current break, minutes left, warning]
    [0, 0, 60, null],
    [30, 19, 11, null],
    [30, 20, 10, "runningOut"],
    [50, 9, 1, "runningOut"],
    [50, 10, 0, "usedUp"],
    [50, 17, -7, "usedUp"],
  ])("%i used + %i now → %i left, %s", (used, current, remaining, warning) => {
    expect(getBreakAllowance(60, used, current)).toEqual({
      remainingMinutes: remaining,
      warning,
    });
  });
});
