import { groupBy, uniq } from "lodash";
import { MenuItem, Order, OrderStatus } from "../../types";
import { getItem } from "../../utils/getItem";

export type ShipmentPreview = {
  shopifyOrderId: string;
  shopifyOrderNumber: string;
  orderIds: number[];
  customerName: string;
  sendNames: string[];
  waitingNames: string[];
};

export type ShipmentPlan = {
  /**
   * Her kargo siparişine 0 TL kopya açılır. Pax asıl siparişten basınca
   * bekleyen ürünü de etikete yazıp "gönderildi" yapıyordu (14 Aralık #7242 dnup);
   * kopyada yalnızca kutuya girenler olur.
   */
  copies: ShipmentPreview[];
  /** Gel-al: kopya yok, müşteriye haber verilir. */
  pickupOrderNumbers: string[];
  /** Daha önce açılmış, henüz kargolanmamış kopyalar: listede numarasıyla kalır. */
  createdCopies: CreatedCopy[];
};

export type CreatedCopy = {
  shopifyOrderNumber: string;
  copyNumber: string;
  customerName: string;
  sendNames: string[];
};

export type PreOrderProduct = { itemId: number; name: string; count: number };

// Backend selectShippableOrders ile aynı kural: kopyaya girebilir mi?
const isShippableForShipment = (order: Order) =>
  Boolean(order.shopifyOrderId) &&
  order.status !== OrderStatus.CANCELLED &&
  !order.isShipped &&
  !order.isShopifyPickUp &&
  !order.preOrderShipmentShopifyOrderId;

// Ön sipariş satırı: sipariş ön siparişken alındı ya da ürün hâlâ ön siparişte.
// Menüde bulunamayan (silinmiş) ürün doğrulanamadığı için bekler.
const isPreOrderLine = (order: Order, items: MenuItem[]) => {
  const item = getItem(order.item, items);
  return Boolean(!item || order.isPreOrder || item.isPreOrder);
};

// Kopyası açılmış ama henüz kargolanmamış satır.
const isInOpenCopy = (order: Order) =>
  Boolean(order.preOrderShipmentShopifyOrderNumber) &&
  !order.isShipped &&
  order.status !== OrderStatus.CANCELLED;

const customerNameOf = (order: Order) =>
  [order.shopifyCustomer?.firstName, order.shopifyCustomer?.lastName]
    .filter(Boolean)
    .join(" ");

const formatLine = (order: Order, items: MenuItem[]) => {
  const name = getItem(order.item, items)?.name ?? "";
  return order.quantity > 1 ? `${order.quantity}x ${name}` : name;
};

/** "Hangi ürün geldi?" listesi: açık ön sipariş satırlarındaki ürünler, sipariş sayısıyla. */
export function listPreOrderProducts(
  orders: Order[],
  items: MenuItem[]
): PreOrderProduct[] {
  const lines = orders.filter(
    (order) =>
      (isShippableForShipment(order) || isInOpenCopy(order)) &&
      isPreOrderLine(order, items) &&
      getItem(order.item, items)
  );
  return Object.entries(groupBy(lines, (order) => order.item))
    .map(([itemId, itemLines]) => ({
      itemId: Number(itemId),
      name: getItem(Number(itemId), items)?.name ?? "",
      count: uniq(itemLines.map((order) => order.shopifyOrderId)).length,
    }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Erdem'in elle yaptığı seçimin kuralı; gelen ürünü personel seçer. Gönderilmemiş
 * her satır:
 * - seçilen ürün: gider (Flip7 Daha Acımasız)
 * - stok ürünü: seçilen ürünle birlikte gider (Flash 10, sleeve)
 * - diğer ön sipariş ürünleri: orijinalde bekler (dnup, Hot Streak)
 * Seçilen ürünü içermeyen sipariş listeye girmez (#8418: sleeve Beyaz Kale'yi bekler).
 * Her siparişe kopya açılır; kopya orijinalde yalnızca kutuya girenleri kapatır.
 */
export function buildShipmentPlan(
  orders: Order[],
  items: MenuItem[],
  arrivedItemIds: number[]
): ShipmentPlan {
  const isArrivedPreOrderLine = (order: Order) =>
    isPreOrderLine(order, items) && arrivedItemIds.includes(order.item);
  const groups = groupBy(
    orders.filter(isShippableForShipment),
    (order) => order.shopifyOrderId
  );

  const plan: ShipmentPlan = {
    copies: [],
    pickupOrderNumbers: [],
    createdCopies: [],
  };
  for (const [shopifyOrderId, group] of Object.entries(groups)) {
    // Yalnızca ön siparişle alınmış satır tetikler; aynı ürün stoktan alındıysa
    // (#8529'daki Daha Acımasız) o sipariş kendi ön sipariş ürününü bekler.
    if (!group.some(isArrivedPreOrderLine)) continue;
    const waiting = group.filter(
      (order) => isPreOrderLine(order, items) && !isArrivedPreOrderLine(order)
    );
    const send = group.filter((order) => !waiting.includes(order));
    plan.copies.push({
      shopifyOrderId,
      shopifyOrderNumber: group[0].shopifyOrderNumber ?? "",
      orderIds: send.map((order) => order._id),
      customerName: customerNameOf(group[0]),
      sendNames: send.map((order) => formatLine(order, items)),
      waitingNames: waiting.map((order) => formatLine(order, items)),
    });
  }

  plan.pickupOrderNumbers = uniq(
    orders
      .filter(
        (order) =>
          order.isShopifyPickUp &&
          !order.isShopifyCustomerPicked &&
          order.status !== OrderStatus.CANCELLED &&
          isArrivedPreOrderLine(order)
      )
      .map((order) => order.shopifyOrderNumber ?? "")
  );

  const copyLines = groupBy(
    orders.filter(isInOpenCopy),
    (order) => order.preOrderShipmentShopifyOrderNumber
  );
  for (const [copyNumber, lines] of Object.entries(copyLines)) {
    if (!lines.some(isArrivedPreOrderLine)) continue;
    plan.createdCopies.push({
      shopifyOrderNumber: lines[0].shopifyOrderNumber ?? "",
      copyNumber,
      customerName: customerNameOf(lines[0]),
      sendNames: lines.map((order) => formatLine(order, items)),
    });
  }
  return plan;
}
