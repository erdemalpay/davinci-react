import { describe, expect, it } from "vitest";
import { Location } from "../types";
import {
  getActiveLocations,
  getOrderStockLocations,
} from "./locationVisibility";

const location = (_id: number, flags: Partial<Location> = {}) =>
  ({ _id, name: `L${_id}`, type: [2], active: true, ...flags } as Location);

const locations = [
  location(1),
  location(2, { isVisibleInOrder: false }),
  location(3, { isArchived: true }),
  location(4, { isVisibleInOrder: true, isArchived: false }),
];
const ids = (list: Location[]) => list.map((l) => l._id);

describe("getActiveLocations", () => {
  it("leaves archived locations out", () => {
    expect(ids(getActiveLocations(locations))).toEqual([1, 2, 4]);
  });

  it("keeps an archived location the edited record already uses", () => {
    expect(ids(getActiveLocations(locations, 3))).toEqual([1, 2, 3, 4]);
    expect(ids(getActiveLocations(locations, ["3"]))).toEqual([1, 2, 3, 4]);
  });

  it("returns an empty list while locations load", () => {
    expect(getActiveLocations(undefined)).toEqual([]);
  });
});

describe("getOrderStockLocations", () => {
  it("leaves hidden and archived locations out", () => {
    expect(ids(getOrderStockLocations(locations))).toEqual([1, 4]);
    expect(ids(getOrderStockLocations(locations, ""))).toEqual([1, 4]);
  });

  it("keeps the location chosen in the form even when hidden", () => {
    expect(ids(getOrderStockLocations(locations, 2))).toEqual([1, 2, 4]);
  });
});
