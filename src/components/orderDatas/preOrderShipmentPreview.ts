import { differenceInDays } from "date-fns";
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
   * 0 TL kopya açılır: bir kısmı daha önce gönderilmiş (Pax etiket basamıyor),
   * bekleyen ön sipariş ürünü var ya da Pax'ın göstermediği kadar eski.
   */
  copies: ShipmentPreview[];
  /** Hiçbir şeyi gönderilmemiş, bekleyeni yok ve Pax'ta görünüyor: etiket asıl siparişten basılır. */
  ownNumber: ShipmentPreview[];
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

// Pax yalnızca son 60 günün siparişlerini gösteriyor (1 Aralık'ta en eski #6609,
// 2 Ekim). Daha eski siparişin etiketi ancak kopyadan basılabiliyor.
const PAX_VISIBLE_DAYS = 60;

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
 * Kopya, bir kısmı daha önce gönderilmiş, bekleyen ön sipariş ürünü olan ya da
 * Pax'ta görünmeyecek kadar eski siparişe açılır; diğerleri Erdem'in 26 Kasım listesindeki gibi kendi
 * numarasından gider.
 */
export function buildShipmentPlan(
  orders: Order[],
  items: MenuItem[],
  arrivedItemIds: number[],
  now: Date
): ShipmentPlan {
  const isArrivedPreOrderLine = (order: Order) =>
    isPreOrderLine(order, items) && arrivedItemIds.includes(order.item);
  const partlyShipped = new Set(
    orders
      .filter(
        (order) => order.isShipped && order.status !== OrderStatus.CANCELLED
      )
      .map((order) => order.shopifyOrderId)
  );
  const groups = groupBy(
    orders.filter(isShippableForShipment),
    (order) => order.shopifyOrderId
  );

  const plan: ShipmentPlan = {
    copies: [],
    ownNumber: [],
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
    const preview: ShipmentPreview = {
      shopifyOrderId,
      shopifyOrderNumber: group[0].shopifyOrderNumber ?? "",
      orderIds: send.map((order) => order._id),
      customerName: customerNameOf(group[0]),
      sendNames: send.map((order) => formatLine(order, items)),
      waitingNames: waiting.map((order) => formatLine(order, items)),
    };
    // Siparişe sonradan satır eklenebiliyor (#6577); yaş en eski satırdan.
    const orderedAt = Math.min(
      ...group.map((order) => new Date(order.createdAt).getTime())
    );
    // Bekleyen ön sipariş ürünü varsa Pax siparişin tamamını kapatıp onu da
    // "gönderildi" yapıyor (14 Aralık #7242 dnup); kopya yalnızca gidenleri kapatır.
    const needsCopy =
      partlyShipped.has(shopifyOrderId) ||
      waiting.length > 0 ||
      differenceInDays(now, orderedAt) >= PAX_VISIBLE_DAYS;
    (needsCopy ? plan.copies : plan.ownNumber).push(preview);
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
