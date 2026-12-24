import { describe, expect, it } from "vitest";
import {
  FairLocationId,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
} from "../types";
import { buildFairOrder, getFairMenuItems, getSaleSummary } from "./fairSale";

const now = new Date("2026-12-22T11:35:00.000Z");
const category = (overrides: Partial<MenuCategory> = {}) =>
  ({ _id: 1, active: true, kitchen: "bar", ...overrides } as MenuCategory);
const item = (overrides: Partial<MenuItem> = {}) =>
  ({
    _id: 5,
    name: "Catan",
    category: 1,
    locations: [2],
    price: 1000,
    ...overrides,
  } as MenuItem);
const order = (overrides: Partial<Order>) =>
  ({ item: 5, quantity: 1, unitPrice: 1000, ...overrides } as Order);

describe("getFairMenuItems", () => {
  it("keeps the products sold in Neorama", () => {
    const sold = item();
    const elsewhere = item({ _id: 6, locations: [1] });
    expect(getFairMenuItems([sold, elsewhere], [category()], now)).toEqual([
      sold,
    ]);
  });

  it("leaves out products of an inactive category", () => {
    expect(
      getFairMenuItems([item()], [category({ active: false })], now)
    ).toEqual([]);
  });

  it("leaves out limited time products whose end date has passed", () => {
    const categories = [category({ isLimitedTime: true })];
    const ended = item({ endDate: "2026-12-21" });
    const running = item({ _id: 6, endDate: "2026-12-30" });
    expect(getFairMenuItems([ended, running], categories, now)).toEqual([
      running,
    ]);
  });
});

describe("buildFairOrder", () => {
  it("writes the order to the fair, already served, with the chosen stock", () => {
    const form = {
      item: 5,
      quantity: 2,
      discountNote: "",
      stockLocation: 6,
      note: "",
    };
    expect(buildFairOrder(form, item(), category(), "hilmi", now)).toEqual({
      ...form,
      location: FairLocationId,
      status: OrderStatus.AUTOSERVED,
      unitPrice: 1000,
      paidQuantity: 0,
      kitchen: "bar",
      createdAt: now,
      preparedAt: now,
      preparedBy: "hilmi",
      deliveredAt: now,
      deliveredBy: "hilmi",
    });
  });
});

describe("getSaleSummary", () => {
  const items = [item(), item({ _id: 6, name: "Dixit" })];
  const catan = order({});
  const dixit = order({ item: 6, quantity: 2, unitPrice: 500 });

  it("lists the products and adds up the amount", () => {
    expect(getSaleSummary([catan, dixit], items)).toEqual({
      products: "Catan x1, Dixit x2",
      total: 2000,
    });
  });

  it("takes percentage and per unit discounts off", () => {
    const percent = { ...dixit, discount: 1, discountPercentage: 10 };
    const amount = { ...dixit, discount: 2, discountAmount: 50 };
    expect(getSaleSummary([catan, percent], items).total).toBe(1900);
    expect(getSaleSummary([catan, amount], items).total).toBe(1900);
  });

  it("leaves cancelled orders out", () => {
    const cancelled = { ...dixit, status: OrderStatus.CANCELLED };
    expect(getSaleSummary([catan, cancelled], items)).toEqual({
      products: "Catan x1",
      total: 1000,
    });
  });
});
