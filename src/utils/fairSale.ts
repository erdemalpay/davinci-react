import {
  AccountStock,
  Fair,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
} from "../types";
import { getItem } from "./getItem";
import { NEORAMA_LOCATION_ID } from "./shopifyPickUpDelivery";

export type FairOrderForm = {
  item: number;
  quantity: number;
  discount?: number;
  discountNote: string | string[];
  note: string;
  createdBy?: string;
};

// Fuarda Neorama'nın ürünleri satılır.
export function getFairMenuItems(
  items: MenuItem[],
  categories: MenuCategory[],
  now: Date
): MenuItem[] {
  return items.filter((item) => {
    const category = getItem(item.category, categories);
    if (!category?.active || !item.locations?.includes(NEORAMA_LOCATION_ID)) {
      return false;
    }
    return !(
      category.isLimitedTime &&
      item.endDate &&
      now > new Date(item.endDate)
    );
  });
}

// Bir üründen o lokasyonda kaç tane satılabilir; pakette en az kalan parça belirler.
export function getSellableStock(
  item: MenuItem,
  stocks: AccountStock[],
  locationId: number
): number {
  const ingredients = (item.itemProduction ?? []).filter(
    (ingredient) => ingredient.isDecrementStock
  );
  if (!ingredients.length) return 0;
  return Math.min(
    ...ingredients.map(({ product, quantity }) => {
      const stock = stocks.find(
        (row) => row.product === product && row.location === locationId
      );
      return Math.floor((stock?.quantity ?? 0) / quantity);
    })
  );
}

// Ürün elden verildiği için sipariş mutfağa düşmeden servis edilmiş açılır;
// fuarın fiyatıyla yazılır ve fuarın stoğundan düşer.
export function buildFairOrder(
  form: FairOrderForm,
  fair: Fair,
  category: MenuCategory | undefined,
  userId: string,
  now: Date
): Partial<Order> {
  return {
    ...form,
    location: fair.location._id,
    stockLocation: fair.location._id,
    status: OrderStatus.AUTOSERVED,
    unitPrice: fair.items.find(({ item }) => item === form.item)?.price,
    paidQuantity: 0,
    kitchen: category?.kitchen,
    createdAt: now,
    preparedAt: now,
    preparedBy: userId,
    deliveredAt: now,
    deliveredBy: userId,
  };
}

// İptal ve iade edilenler satılmış sayılmaz.
export const isSoldOrder = (order: Order) =>
  order.status !== OrderStatus.CANCELLED &&
  order.status !== OrderStatus.RETURNED;

// Siparişin indirim düşülmüş tutarı.
export function getOrderAmount(order: Order): number {
  const amount = order.unitPrice * order.quantity;
  if (!order.discount) return amount;
  return (
    amount -
    (amount * (order.discountPercentage ?? 0)) / 100 -
    (order.discountAmount ?? 0) * order.quantity
  );
}
