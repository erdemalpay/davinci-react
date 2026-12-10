import { describe, expect, it } from "vitest";
import { formatPhone } from "./formatPhone";

describe("formatPhone", () => {
  it.each([
    ["5321234567", "532 123 45 67"],
    ["05321234567", "532 123 45 67"],
    ["905321234567", "532 123 45 67"],
    ["(0532) 123-45-67", "532 123 45 67"],
    ["53212", "532 12"],
    ["532123456789", "532 123 45 67"],
    ["+49 151 2345 6789", "+4915123456789"],
    ["+90 532 123 45 67", "+905321234567"],
    ["abc", ""],
  ])("%s → %s", (input, expected) => {
    expect(formatPhone(input)).toBe(expected);
  });
});
