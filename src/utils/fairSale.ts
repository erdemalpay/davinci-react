import {
  FairLocationId,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
} from "../types";
import { getItem } from "./getItem";
import { formatQuantity } from "./quantity";
import { NEORAMA_LOCATION_ID } from "./shopifyPickUpDelivery";

export type FairOrderForm = {
  item: number;
  quantity: number;
  discount?: number;
  discountNote: string | string[];
  stockLocation: number;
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

// Ürün elden verildiği için sipariş mutfağa düşmeden servis edilmiş açılır.
export function buildFairOrder(
  form: FairOrderForm,
  item: MenuItem,
  category: MenuCategory | undefined,
  userId: string,
  now: Date
): Partial<Order> {
  return {
    ...form,
    location: FairLocationId,
    status: OrderStatus.AUTOSERVED,
    unitPrice: item.price,
    paidQuantity: 0,
    kitchen: category?.kitchen,
    createdAt: now,
    preparedAt: now,
    preparedBy: userId,
    deliveredAt: now,
    deliveredBy: userId,
  };
}

// Satışın listede görünen ürünleri ve indirim düşülmüş tutarı.
export function getSaleSummary(
  orders: Order[],
  items: MenuItem[]
): { products: string; total: number } {
  const activeOrders = orders.filter(
    (order) => order.status !== OrderStatus.CANCELLED
  );
  return {
    products: activeOrders
      .map(
        (order) =>
          `${getItem(order.item, items)?.name ?? ""} x${formatQuantity(
            order.quantity
          )}`
      )
      .join(", "),
    total: activeOrders.reduce((total, order) => {
      const amount = order.unitPrice * order.quantity;
      if (!order.discount) return total + amount;
      return (
        total +
        amount -
        (amount * (order.discountPercentage ?? 0)) / 100 -
        (order.discountAmount ?? 0) * order.quantity
      );
    }, 0),
  };
}
