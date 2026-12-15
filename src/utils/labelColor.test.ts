import { describe, expect, it } from "vitest";
import { getLabelStyle, getLabelTextColor } from "./labelColor";

const DARK = "#111827";
const WHITE = "#ffffff";

describe("getLabelTextColor", () => {
  it.each(["#f8e71c", "#ff9900", "#b8e994", "#fff", "#F8E71C", "#f8e71cff"])(
    "uses dark text on light %s",
    (color) => expect(getLabelTextColor(color)).toBe(DARK)
  );

  it.each(["#d0021b", "#4a90e2", "#30629c", "#417505", "#b37a20", "#000"])(
    "keeps white text on dark %s",
    (color) => expect(getLabelTextColor(color)).toBe(WHITE)
  );

  it("keeps white text when the color can't be parsed", () => {
    expect(getLabelTextColor("rebeccapurple")).toBe(WHITE);
  });
});

describe("getLabelStyle", () => {
  it.each([undefined, ""])("falls back to gray with dark text for %j", (c) => {
    expect(getLabelStyle(c)).toEqual({ backgroundColor: "#e5e7eb", color: DARK });
  });

  it("keeps the chosen background", () => {
    expect(getLabelStyle("#4a90e2")).toEqual({
      backgroundColor: "#4a90e2",
      color: WHITE,
    });
  });
});
