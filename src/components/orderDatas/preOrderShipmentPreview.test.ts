import { describe, expect, it } from "vitest";
import { MenuItem, Order, OrderStatus } from "../../types";
import {
  buildShipmentPlan,
  listPreOrderProducts,
} from "./preOrderShipmentPreview";

const FLIP7_DA = 1781;
const DNUP = 1775;
const BEYAZ_KALE = 1757;
const HOT_STREAK = 1751;
const FLASH_10 = 900;
const SLEEVE = 901;
const NOW = new Date("2026-12-01T10:00:00Z");

// Switch'ler bilerek karışık: seçim switch'e bakmaz.
const items = [
  { _id: FLIP7_DA, name: "Flip7 Daha Acımasız", isPreOrder: false },
  { _id: DNUP, name: "dnup", isPreOrder: true },
  { _id: BEYAZ_KALE, name: "Beyaz Kale", isPreOrder: true },
  { _id: HOT_STREAK, name: "Hot Streak", isPreOrder: true },
  { _id: FLASH_10, name: "Flash 10" },
  { _id: SLEEVE, name: "Sleeve Kings Mini Euro" },
] as MenuItem[];

let nextId = 1;
const line = (
  shopifyOrderNumber: string,
  item: number,
  over: Partial<Order> = {}
) =>
  ({
    _id: nextId++,
    shopifyOrderId: `id-${shopifyOrderNumber}`,
    shopifyOrderNumber,
    shopifyCustomer: { firstName: "Burak", lastName: "Özoğuz" },
    item,
    quantity: 1,
    status: OrderStatus.PENDING,
    createdAt: new Date("2026-10-20T10:00:00Z"),
    ...over,
  } as Order);

describe("buildShipmentPlan", () => {
  it("#5991: bir kismi gonderilmis siparise kopya; Flash 10 eklenir, dnup bekler", () => {
    const flip7 = line("5991", FLIP7_DA, { isPreOrder: true });
    const flash10 = line("5991", FLASH_10);
    const dnup = line("5991", DNUP, { isPreOrder: true });
    const shippedSleeve = line("5991", SLEEVE, { isShipped: true });

    const plan = buildShipmentPlan(
      [flip7, flash10, dnup, shippedSleeve],
      items,
      [FLIP7_DA],
      NOW
    );

    expect(plan.copies).toEqual([
      {
        shopifyOrderId: "id-5991",
        shopifyOrderNumber: "5991",
        orderIds: [flip7._id, flash10._id],
        customerName: "Burak Özoğuz",
        sendNames: ["Flip7 Daha Acımasız", "Flash 10"],
        waitingNames: ["dnup"],
      },
    ]);
    expect(plan.ownNumber).toEqual([]);
  });

  it("#6999: hic gonderilmemis siparis kendi numarasindan gider", () => {
    const plan = buildShipmentPlan(
      [line("6999", HOT_STREAK, { isPreOrder: true }), line("6999", SLEEVE)],
      items,
      [HOT_STREAK],
      NOW
    );

    expect(plan.copies).toEqual([]);
    expect(plan.ownNumber[0].sendNames).toEqual([
      "Hot Streak",
      "Sleeve Kings Mini Euro",
    ]);
  });

  it("#5684: hic gonderilmemis ama Pax'ta gorunmeyecek kadar eski siparise kopya", () => {
    const plan = buildShipmentPlan(
      [
        line("5684", FLIP7_DA, {
          isPreOrder: true,
          createdAt: new Date("2026-09-02T10:00:00Z"),
        }),
      ],
      items,
      [FLIP7_DA],
      NOW
    );

    expect(plan.copies.map((preview) => preview.shopifyOrderNumber)).toEqual([
      "5684",
    ]);
    expect(plan.ownNumber).toEqual([]);
  });

  it("#7242: bekleyen on siparis urunu olan siparise kopya; dnup kutuya girmez", () => {
    const kanliAy = line("7242", FLIP7_DA, { isPreOrder: true });
    const sleeve = line("7242", SLEEVE);
    const dnup = line("7242", DNUP, { isPreOrder: true });

    const plan = buildShipmentPlan(
      [kanliAy, sleeve, dnup],
      items,
      [FLIP7_DA],
      NOW
    );

    expect(plan.ownNumber).toEqual([]);
    expect(plan.copies).toEqual([
      {
        shopifyOrderId: "id-7242",
        shopifyOrderNumber: "7242",
        orderIds: [kanliAy._id, sleeve._id],
        customerName: "Burak Özoğuz",
        sendNames: ["Flip7 Daha Acımasız", "Sleeve Kings Mini Euro"],
        waitingNames: ["dnup"],
      },
    ]);
  });

  it("#6577: siparise sonradan eklenen satir yasi kucultmez, en eski satir sayilir", () => {
    // Liste canlıdaki gibi en yeni satır başta (createdAt: -1).
    const plan = buildShipmentPlan(
      [
        line("6577", SLEEVE, { createdAt: new Date("2026-11-28T10:00:00Z") }),
        line("6577", FLIP7_DA, {
          isPreOrder: true,
          createdAt: new Date("2026-09-25T10:00:00Z"),
        }),
      ],
      items,
      [FLIP7_DA],
      NOW
    );

    expect(plan.copies.map((preview) => preview.shopifyOrderNumber)).toEqual([
      "6577",
    ]);
    expect(plan.ownNumber).toEqual([]);
  });

  it("#8418: Beyaz Kale secilmedikce sleeve tek basina gitmez", () => {
    const orders = [
      line("8418", BEYAZ_KALE, { isPreOrder: true }),
      line("8418", SLEEVE),
    ];

    expect(buildShipmentPlan(orders, items, [FLIP7_DA], NOW)).toEqual({
      copies: [],
      ownNumber: [],
      pickupOrderNumbers: [],
      createdCopies: [],
    });
  });

  it("#8529: stoktan alinan Daha Acimasiz tetiklemez, Hot Streak ile birlikte gider", () => {
    const orders = [
      line("8529", FLIP7_DA),
      line("8529", SLEEVE),
      line("8529", HOT_STREAK, { isPreOrder: true }),
    ];

    expect(buildShipmentPlan(orders, items, [FLIP7_DA], NOW).ownNumber).toEqual(
      []
    );
    expect(
      buildShipmentPlan(orders, items, [HOT_STREAK], NOW).ownNumber[0].sendNames
    ).toEqual(["Flip7 Daha Acımasız", "Sleeve Kings Mini Euro", "Hot Streak"]);
  });

  it("gel-al siparisi kopyaya girmez, haber verilecekler listesine girer", () => {
    const plan = buildShipmentPlan(
      [
        line("5571", FLIP7_DA, { isPreOrder: true, isShopifyPickUp: true }),
        line("5578", FLIP7_DA, {
          isPreOrder: true,
          isShopifyPickUp: true,
          isShopifyCustomerPicked: true,
        }),
      ],
      items,
      [FLIP7_DA],
      NOW
    );

    expect(plan.copies).toEqual([]);
    expect(plan.ownNumber).toEqual([]);
    expect(plan.pickupOrderNumbers).toEqual(["5571"]);
  });

  it("#1335: acilmis ama kargolanmamis kopya listede numarasiyla kalir", () => {
    const plan = buildShipmentPlan(
      [
        line("1335", FLIP7_DA, {
          isPreOrder: true,
          preOrderShipmentShopifyOrderId: "999",
          preOrderShipmentShopifyOrderNumber: "#1336",
        }),
        line("1335", SLEEVE, { isShipped: true }),
      ],
      items,
      [FLIP7_DA],
      NOW
    );

    expect(plan.copies).toEqual([]);
    expect(plan.createdCopies).toEqual([
      {
        shopifyOrderNumber: "1335",
        copyNumber: "#1336",
        customerName: "Burak Özoğuz",
        sendNames: ["Flip7 Daha Acımasız"],
      },
    ]);
  });

  it("iptal ve menude olmayan satirlar gitmez", () => {
    const plan = buildShipmentPlan(
      [
        line("5580", FLIP7_DA, { isPreOrder: true }),
        line("5580", FLASH_10, { status: OrderStatus.CANCELLED }),
        line("5580", 4242),
      ],
      items,
      [FLIP7_DA],
      NOW
    );

    // Menüde bulunamayan ürün bekler, bu yüzden sipariş kopyaya gider.
    expect(plan.copies[0].sendNames).toEqual(["Flip7 Daha Acımasız"]);
  });
});

describe("listPreOrderProducts", () => {
  it("acik on siparis urunlerini siparis sayisiyla listeler, menude olmayani atlar", () => {
    expect(
      listPreOrderProducts(
        [
          line("5991", FLIP7_DA, { isPreOrder: true }),
          line("5991", DNUP, { isPreOrder: true }),
          line("6040", FLIP7_DA, { isPreOrder: true }),
          line("6040", FLASH_10),
          line("7028", 4242, { isPreOrder: true }),
        ],
        items
      )
    ).toEqual([
      { itemId: FLIP7_DA, name: "Flip7 Daha Acımasız", count: 2 },
      { itemId: DNUP, name: "dnup", count: 1 },
    ]);
  });
});
