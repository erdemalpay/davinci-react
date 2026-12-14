import { describe, expect, it } from "vitest";
import { sortMenuSearchOptions } from "./menuSearch";

const sortFor = (query: string, values: string[]) =>
  [...values].sort(
    (a, b) => sortMenuSearchOptions(a, b, query) || a.localeCompare(b)
  );

describe("sortMenuSearchOptions", () => {
  it("puts the page before longer pages and tabs that share the prefix", () => {
    expect(
      sortFor("stok", [
        "stok gecmis raporlari",
        "stok gecmis raporlari / tuketim raporu",
        "stoklar / sayim",
        "urun stok gecmisi",
        "stoklar",
      ])
    ).toEqual([
      "stoklar",
      "stok gecmis raporlari",
      "stoklar / sayim",
      "stok gecmis raporlari / tuketim raporu",
      "urun stok gecmisi",
    ]);
  });

  it("puts an exact match first", () => {
    expect(sortFor("stoklar", ["stoklar / sayim", "stoklar"])).toEqual([
      "stoklar",
      "stoklar / sayim",
    ]);
  });
});
