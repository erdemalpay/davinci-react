import { describe, expect, it } from "vitest";
import {
  AccountStock,
  Fair,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
} from "../types";
import {
  buildFairOrder,
  getFairMenuItems,
  getOrderAmount,
  getSellableStock,
  isSoldOrder,
} from "./fairSale";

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

describe("getSellableStock", () => {
  const stocks = [
    { product: "catan", location: 18, quantity: 9 },
    { product: "catan", location: 6, quantity: 50 },
    { product: "sleeve", location: 18, quantity: 5 },
  ] as AccountStock[];
  const production = (
    product: string,
    quantity = 1,
    isDecrementStock = true
  ) => ({
    product,
    quantity,
    isDecrementStock,
  });

  it("reads the stock of the given location only", () => {
    const catan = item({ itemProduction: [production("catan")] });
    expect(getSellableStock(catan, stocks, 18)).toBe(9);
    expect(getSellableStock(catan, stocks, 2)).toBe(0);
  });

  it("is limited by the scarcest part of a bundle", () => {
    const bundle = item({
      itemProduction: [
        production("catan"),
        production("sleeve", 2),
        production("bag", 1, false),
      ],
    });
    expect(getSellableStock(bundle, stocks, 18)).toBe(2);
  });

  it("is 0 for a product without stock tracking", () => {
    expect(getSellableStock(item(), stocks, 18)).toBe(0);
  });
});

describe("buildFairOrder", () => {
  it("writes the order already served, with the fair's own price and stock", () => {
    const fair = {
      location: { _id: 18, name: "CerModern" },
      items: [{ item: 5, price: 900, quantity: 3 }],
    } as Fair;
    const form = { item: 5, quantity: 2, discountNote: "", note: "" };
    expect(buildFairOrder(form, fair, category(), "hilmi", now)).toEqual({
      ...form,
      location: 18,
      stockLocation: 18,
      status: OrderStatus.AUTOSERVED,
      unitPrice: 900,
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

describe("isSoldOrder", () => {
  it("leaves out cancelled and returned orders", () => {
    expect(isSoldOrder(order({ status: OrderStatus.AUTOSERVED }))).toBe(true);
    expect(isSoldOrder(order({ status: OrderStatus.CANCELLED }))).toBe(false);
    expect(isSoldOrder(order({ status: OrderStatus.RETURNED }))).toBe(false);
  });
});

describe("getOrderAmount", () => {
  const dixit = order({ quantity: 2, unitPrice: 500 });

  it("multiplies the price by the quantity", () => {
    expect(getOrderAmount(dixit)).toBe(1000);
  });

  it("takes percentage and per unit discounts off", () => {
    expect(
      getOrderAmount({ ...dixit, discount: 1, discountPercentage: 10 })
    ).toBe(900);
    expect(getOrderAmount({ ...dixit, discount: 2, discountAmount: 50 })).toBe(
      900
    );
  });
});
