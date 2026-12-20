import { describe, expect, it } from "vitest";
import { buildUserColors } from "./SessionTimeline";

describe("buildUserColors", () => {
  it("gives everyone on the day's timelines a different colour", () => {
    // kemal and kagan once shared a colour picked from their ids.
    const colors = buildUserColors(
      [
        { _id: 1, user: "sarp", startHour: "14:00" },
        { _id: 2, user: "kemal", startHour: "14:13" },
        { _id: 3, user: { _id: "kagan" }, startHour: "16:23" },
      ],
      [
        { _id: 4, user: "kemal", startHour: "13:48" },
        { _id: 5, user: "kadir", startHour: "14:09" },
      ]
    );
    expect(Object.keys(colors)).toEqual(["kemal", "sarp", "kadir", "kagan"]);
    expect(new Set(Object.values(colors)).size).toBe(4);
  });

  it("counts hours past midnight as the end of the day", () => {
    const colors = buildUserColors([
      { _id: 1, user: "late", startHour: "00:10" },
      { _id: 2, user: "early", startHour: "23:00" },
    ]);
    expect(Object.keys(colors)).toEqual(["early", "late"]);
  });
});
