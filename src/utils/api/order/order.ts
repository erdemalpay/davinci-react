import {
  QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { Paths, useGet, useGetList, useMutationApi } from "../factory";
import { patch, post } from "../index";
import { useDateContext } from "./../../../context/Date.context";
import { useLocationContext } from "./../../../context/Location.context";
import { useOrderContext } from "./../../../context/Order.context";
import {
  CategorySummaryCompareResponse,
  ItemPlatformKey,
  ItemPlatformOrdersResponse,
  ItemPlatformSummaryResponse,
  Order,
  PersonalOrderDataType,
  PopularDiscounts,
  Table,
} from "./../../../types/index";

export interface CreateOrderForDiscountPayload {
  orders: {
    totalQuantity: number;
    selectedQuantity: number;
    orderId: number;
  }[];
  discount: number;
  discountPercentage?: number;
  discountAmount?: number;
  customDiscountAmount?: number;
  discountNote?: string | string[];
}
interface CreateOrderForDivide {
  tableId?: number;
  orders: {
    totalQuantity: number;
    selectedQuantity: number;
    orderId: number;
  }[];
}
interface CombineTablePayload {
  orders: Order[];
  oldTableId: number;
  transferredTableId: number;
}
interface DailySummary {
  topOrderCreators: Array<{
    orderCount: number;
    userId: string;
    userName: string;
  }>;
  topOrderDeliverers: Array<{
    orderCount: number;
    userId: string;
    userName: string;
  }>;
  topCollectionCreators: Array<{
    collectionCount: number;
    userId: string;
    userName: string;
  }>;
  orderPreparationStats: {
    average: {
      ms: number;
      formatted: string;
    };
    topOrders: Array<{
      order: {
        _id: number;
        item: number;
        orderTable: Table;
        deliveredAt: Date;
      };
      ms: number;
      formatted: string;
    }>;
  };
  buttonCallStats: {
    averageDuration: string;
    longestCalls: Array<{
      tableName: string;
      duration: string;
      finishHour: string;
    }>;
  };
  gameplayStats: {
    topMentors: Array<{
      gameplayCount: number;
      mentoredBy: string;
    }>;
    topComplexGames: Array<{
      mentors: string[];
      gameId: number;
      name: string;
      narrationDurationPoint: number;
    }>;
  };
}

export interface PopularOrderItemLast30Days {
  value: number;
  label: string;
}

interface TransferTablePayload {
  orders: Order[];
  oldTableId: number;
  transferredTableName: string;
}
interface ReturnOrderPayload {
  orderId: number;
  returnQuantity: number;
  paymentMethod: string;
}
interface CreateMultipleOrderPayload {
  orders: Partial<Order>[];
  table: Table;
}
interface SelectedOrderTransferPayload {
  orders: {
    totalQuantity: number;
    selectedQuantity: number;
    orderId: number;
  }[];
  transferredTableId: number;
}
interface CancelOrderForDiscount {
  orderId: number;
  cancelQuantity: number;
}
interface UpdateMultipleOrder {
  ids: number[];
  updates: Partial<Order>;
}
// interface CancelIkasOrder {
//   ikasId: string;
//   quantity: number;
// }
interface ShopifyOrderSyncResult {
  cancelledCount: number;
  addedCount: number;
  panelAmount: number;
  shopifyNetPayment: number;
  isAmountMatched: boolean;
}
interface CancelTrendyolOrder {
  trendyolLineItemId: string;
  quantity: number;
}

const baseUrl = `${Paths.Order}`;
export function useOrderMutations() {
  const { updateItem: updateOrder, createItem: createOrder } =
    useMutationApi<Order>({
      baseQuery: baseUrl,
      // Masa kartları, ödeme ekranı ve mutfak sayfası siparişleri bu
      // listelerden okur; ['/order'] anahtarını okuyan ekran yok.
      isAdditionalInvalidate: true,
      additionalInvalidates: [
        [`${Paths.Order}/today`],
        [`${Paths.Order}/table`],
        [`${Paths.Order}/query`],
        [`${Paths.Order}/collection/query`],
      ],
    });

  return { updateOrder, createOrder };
}
const shopifyWarningMessages: Record<string, string> = {
  SHOPIFY_READY_FOR_PICKUP_FAILED:
    "Saved, but Shopify could not be set to ready for pickup",
  SHOPIFY_READY_FOR_PICKUP_SKIPPED:
    "Saved, but no Shopify package was marked ready for pickup",
  SHOPIFY_FULFILLMENT_FAILED: "Saved, but the Shopify order could not be closed",
  SHOPIFY_FULFILLMENT_SKIPPED:
    "Saved, but no Shopify package matched the delivered products",
  PICKUP_STOCK_TRANSFER_FAILED:
    "Saved, but the stock could not be transferred to the depot; transfer it manually",
};

/** @deprecated IkasPickUp temizliği yapılınca kaldırılacak (bu hooku sadece ikas kullanıyordu) */
export const useSimpleOrderMutations = () => useShopifyPickUpOrderMutation();

export function useShopifyPickUpOrderMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const queryKeyPrefix = [`${Paths.Order}/shopify-pick-up/query`];

  const { mutate: updateSimpleOrder, isPending } = useMutation({
    mutationFn: ({ id, updates }: { id: number; updates: Partial<Order> }) =>
      patch<Partial<Order>, Order>({
        path: `${Paths.Order}/simple/${id}`,
        payload: updates,
      }),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: queryKeyPrefix });

      const snapshots = queryClient
        .getQueriesData<Order[]>({ queryKey: queryKeyPrefix })
        .map(([key, data]) => ({ key, data }));

      queryClient.setQueriesData<Order[]>({ queryKey: queryKeyPrefix }, (old) =>
        old?.map((order) =>
          order._id === id ? { ...order, ...updates } : order
        ) ?? []
      );

      return { snapshots };
    },
    onSuccess: (_data, variables) => {
      if (variables.updates.isShopifyCustomerPicked === true) {
        toast.success(t("Order marked as delivered"));
      } else if (variables.updates.isShopifyCustomerPicked === false) {
        toast.success(t("Order marked as undelivered"));
      } else {
        toast.success(t("Order updated successfully"));
      }
      const warning = shopifyWarningMessages[_data?.shopifyWarning ?? ""];
      if (warning) {
        toast.warning(t(warning));
      }
    },
    onError: (_err, _variables, context) => {
      context?.snapshots?.forEach(({ key, data }) => {
        queryClient.setQueryData(key, data);
      });
      const message =
        (_err as any)?.response?.data?.message ?? t("An unexpected error occurred");
      toast.error(message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyPrefix });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/query`],
      });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
  });

  const { mutate: updateSimpleOrdersBulk, isPending: isBulkPending } = useMutation({
    mutationFn: (payload: {
      ids: number[];
      updates: Partial<Order>;
      pickupStockLocation?: number;
    }) =>
      patch<typeof payload, Order[]>({
        path: `${Paths.Order}/simple-bulk`,
        payload,
      }),
    onMutate: async ({ ids, updates }) => {
      await queryClient.cancelQueries({ queryKey: queryKeyPrefix });
      const snapshots = queryClient
        .getQueriesData<Order[]>({ queryKey: queryKeyPrefix })
        .map(([key, data]) => ({ key, data }));
      queryClient.setQueriesData<Order[]>({ queryKey: queryKeyPrefix }, (old) =>
        old?.map((order) =>
          ids.includes(order._id) ? { ...order, ...updates } : order
        ) ?? []
      );
      return { snapshots };
    },
    onSuccess: (_data, variables) => {
      if (variables.updates.isShopifyCustomerPicked === true) {
        toast.success(t("Order marked as delivered"));
      } else if (variables.updates.isShopifyCustomerPicked === false) {
        toast.success(t("Order marked as undelivered"));
      } else {
        toast.success(t("Order updated successfully"));
      }
      const warning =
        shopifyWarningMessages[
          _data?.find((order) => order.shopifyWarning)?.shopifyWarning ?? ""
        ];
      if (warning) {
        toast.warning(t(warning));
      }
    },
    onError: (_err, _variables, context) => {
      context?.snapshots?.forEach(({ key, data }) => {
        queryClient.setQueryData(key, data);
      });
      const message =
        (_err as any)?.response?.data?.message ?? t("An unexpected error occurred");
      toast.error(message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyPrefix });
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/collection/query`] });
    },
  });

  return { updateSimpleOrder, updateSimpleOrdersBulk, isPending: isPending || isBulkPending };
}

export function deleteTableOrders({ ids }: { ids: number[] }) {
  return patch({
    path: `/order/delete_multiple`,
    payload: { ids },
  });
}
export function updateOrders(orders: Order[]) {
  return patch({
    path: `/order/update_bulk`,
    payload: { orders },
  });
}
export function combineTable(payload: CombineTablePayload) {
  return post({
    path: `/order/table_combine`,
    payload: payload,
  });
}
export function transferTable(payload: TransferTablePayload) {
  return post({
    path: `/order/table_transfer`,
    payload: payload,
  });
}

export function returnOrder(payload: ReturnOrderPayload) {
  return post({
    path: `/order/return_order`,
    payload: payload,
  });
}
export function updateOrderForCancel(payload: {
  id: number;
  updates: Partial<Order>;
  tableId?: number;
}) {
  return patch({
    path: `/order/${payload.id}/cancel`,
    payload: payload.updates,
  });
}

export function useCancelOrderMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: updateOrderForCancel,
    onError: (_err: { response?: { data?: { message?: string } } }) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
      if (variables?.tableId) {
        queryClient.invalidateQueries({
          queryKey: [`${Paths.Order}/table`, variables.tableId],
        });
      }
    },
  });
}
export function useUpdateOrderForCancelMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: updateOrderForCancel,
    onMutate: async (payload) => {
      const queryKey = [`${Paths.Order}/table`, payload.tableId];
      // Cancel any outgoing refetches to prevent overwriting the optimistic update
      await queryClient.cancelQueries({ queryKey });
      // Snapshot the previous value
      const previousTableOrders =
        queryClient.getQueryData<Order[]>(queryKey) || [];
      //remove the order from the table
      const updatedTableOrders = previousTableOrders.filter(
        (order) => order._id !== payload.id
      );
      //update the table orders
      queryClient.setQueryData<Order[]>(queryKey, updatedTableOrders);

      // Return the previous state in case of rollback
      return { previousTableOrders, tableId: payload.tableId };
    },
    onError: (_err: any, _newTable, context) => {
      if (context?.previousTableOrders) {
        queryClient.setQueryData<Order[]>(
          [`${baseUrl}/table/${context.tableId}`],
          context.previousTableOrders
        );
      }

      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function useTransferTableMutations() {
  const queryKey = [`${Paths.Tables}`];
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: transferTable,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
    },
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function useCombineTableMutation() {
  const tableBaseUrl = `${Paths.Tables}`;
  const { selectedLocationId } = useLocationContext();
  const { selectedDate } = useDateContext();
  const queryKey = [tableBaseUrl, selectedLocationId, selectedDate];
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: combineTable,
    onMutate: async ({
      orders,
      oldTableId,
      transferredTableId,
    }: CombineTablePayload) => {
      // Cancel any outgoing refetches to prevent overwriting the optimistic update
      await queryClient.cancelQueries({ queryKey });

      // Snapshot the previous value
      const previousTables = queryClient.getQueryData<Table[]>(queryKey) || [];

      // Create a deep copy of the tables to avoid mutating the original data
      const updatedTables: Table[] = JSON.parse(JSON.stringify(previousTables));

      const oldTable = updatedTables.find((table) => table._id === oldTableId);
      const newTable = updatedTables.find(
        (table) => table._id === transferredTableId
      );

      if (oldTable && newTable) {
        newTable.gameplays = [
          ...(newTable.gameplays || []),
          ...(oldTable.gameplays || []),
        ];

        newTable.orders = [
          ...((newTable.orders as any) || []),
          ...(oldTable.orders || []),
        ];

        // Filter out the old table and the new table (which will be re-added with updated values)
        const remainingTables = updatedTables.filter(
          (table) =>
            table._id !== oldTableId && table._id !== transferredTableId
        );

        // Update the tables list with the new state of the transferred table
        queryClient.setQueryData<Table[]>(queryKey, [
          ...remainingTables,
          newTable,
        ]);
      }

      // Return the previous state in case of rollback
      return { previousTables };
    },
    onError: (_err: any, _newTable, context) => {
      if (context?.previousTables) {
        queryClient.setQueryData<Table[]>(queryKey, context.previousTables);
      }

      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}
export function selectedOrderTransfer(payload: SelectedOrderTransferPayload) {
  return post({
    path: `/order/selected_order_transfer`,
    payload: payload,
  });
}
export function useSelectedOrderTransferMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: selectedOrderTransfer,
    onSettled: () => refreshPaymentScreenOrders(queryClient),
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}

export function useUpdateOrdersMutation() {
  const queryKey = [`${Paths.Order}/today`];
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: updateOrders,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
    },

    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function useReturnOrdersMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: returnOrder,
    onMutate: async () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function useGetTableOrders(tableId: number) {
  const queryClient = useQueryClient();
  const { selectedDate } = useDateContext();

  const tableOrders = useGetList<Order>(
    `${baseUrl}/table/${tableId}`,
    [`${Paths.Order}/table`, tableId],
    true
  );

  useEffect(() => {
    if (!tableOrders || tableOrders.length === 0) return;

    // keep todayOrders in sync with this table
    queryClient.setQueryData<Order[]>(
      [`${baseUrl}/today`, selectedDate],
      (oldTodayOrders) => {
        const current = oldTodayOrders ?? [];
        if (selectedDate === (tableOrders[0]?.table as Table)?.date) {
          // 1. remove existing orders for this table
          const withoutThisTable = current.filter(
            (order) => (order.table as Table)?._id !== tableId
          );

          // 2. add fresh table orders
          return [...withoutThisTable, ...tableOrders];
        }
        return current;
      }
    );
  }, [tableOrders, selectedDate, tableId, queryClient]);

  return tableOrders;
}

export function useGetPersonalOrderDatas() {
  const { filterPanelFormElements } = useOrderContext();

  let url = `${baseUrl}/personal?after=${filterPanelFormElements.after}&before=${filterPanelFormElements.before}&eliminatedDiscounts=${filterPanelFormElements.eliminatedDiscounts}`;

  if (filterPanelFormElements.location) {
    url = url.concat(`&location=${filterPanelFormElements.location}`);
  }

  return useGetList<PersonalOrderDataType>(
    url,
    [
      `${Paths.Order}/personal`,
      filterPanelFormElements.after,
      filterPanelFormElements.before,
      filterPanelFormElements.eliminatedDiscounts,
      filterPanelFormElements.location,
    ],
    true
  );
}

export function updateMultipleOrders(payload: UpdateMultipleOrder) {
  return patch({
    path: `/order/update_multiple`,
    payload,
  });
}
export function createMultipleOrder(payload: CreateMultipleOrderPayload) {
  return post({
    path: `/order/create_multiple`,
    payload,
  });
}
// export function cancelIkasOrder(payload: CancelIkasOrder) {
//   return post({
//     path: `/order/cancel-ikas-order`,
//     payload,
//   });
// }
// export function useCancelIkasOrderMutation() {
//   const queryClient = useQueryClient();
//   return useMutation({
//     mutationFn: cancelIkasOrder,
//     onMutate: async () => {
//       queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
//       queryClient.invalidateQueries({
//         queryKey: [`${Paths.Order}/collection/query`],
//       });
//     },
//     onSettled: () => {
//       queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
//       queryClient.invalidateQueries({
//         queryKey: [`${Paths.Order}/collection/query`],
//       });
//     },
//     onError: (_err: any) => {
//       const errorMessage =
//         _err?.response?.data?.message || "An unexpected error occurred";
//       setTimeout(() => toast.error(errorMessage), 200);
//     },
//   });
// }
export function syncShopifyOrder(shopifyOrderId: string) {
  return post<Record<string, never>, ShopifyOrderSyncResult>({
    path: `${Paths.Shopify}/orders/${shopifyOrderId}/sync`,
    payload: {},
  });
}
export function useSyncShopifyOrderMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: syncShopifyOrder,
    onSuccess: (result) => {
      const changeCount = result.cancelledCount + result.addedCount;
      setTimeout(() => {
        toast.success(
          changeCount > 0
            ? t(
                "Synced with Shopify: {{cancelled}} cancelled, {{added}} added",
                {
                  cancelled: result.cancelledCount,
                  added: result.addedCount,
                }
              )
            : t("Order is already in sync with Shopify")
        );
        if (!result.isAmountMatched) {
          toast.warning(
            t(
              "Collection amount ({{panelAmount}}) differs from Shopify net payment ({{shopifyNetPayment}})",
              {
                panelAmount: result.panelAmount,
                shopifyNetPayment: result.shopifyNetPayment,
              }
            )
          );
        }
      }, 200);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onError: (_err: { response?: { data?: { message?: string } } }) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
interface CancelHepsiburadaOrder {
  hepsiburadaLineItemId: string;
  quantity: number;
}
export function cancelTrendyolOrder(payload: CancelTrendyolOrder) {
  return post({
    path: `/order/cancel-trendyol-order`,
    payload: {
      trendyolLineItemId: payload.trendyolLineItemId,
      quantity: Number(payload.quantity),
    },
  });
}
export function useCancelTrendyolOrderMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: cancelTrendyolOrder,
    onMutate: async () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}

export function cancelHepsiburadaOrder(payload: CancelHepsiburadaOrder) {
  return post({
    path: `/order/cancel-hepsiburada-order`,
    payload: {
      hepsiburadaLineItemId: payload.hepsiburadaLineItemId,
      quantity: Number(payload.quantity),
    },
  });
}
export function useCancelHepsiburadaOrderMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: cancelHepsiburadaOrder,
    onMutate: async () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/query`] });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function useCreateMultipleOrderMutation() {
  const queryKey = [`${Paths.Order}/today`];
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: createMultipleOrder,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
    },
    // onSettled: () => {
    //   queryClient.invalidateQueries(queryKey);
    // },
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}

export function useUpdateMultipleOrderMutation() {
  const queryKey = [`${Paths.Order}/today`];
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: updateMultipleOrders,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
    },
    // onSettled: () => {
    //   queryClient.invalidateQueries(queryKey);
    // },
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}

export function useGetOrders(category?: (number | string)[] | string, enabled = true) {
  const { filterPanelFormElements } = useOrderContext();
  let url = `${baseUrl}/query?after=${filterPanelFormElements.after}`;
  const parameters = [
    "before",
    "discount",
    "createdBy",
    "preparedBy",
    "deliveredBy",
    "cancelledBy",
    "status",
    "location",
    "stockLocation",
    "item",
    "hasTaxNumberCompanyName",
    "salesChannel",
  ];
  if (category || filterPanelFormElements.category !== "") {
    url = url.concat(
      `&category=${category || filterPanelFormElements.category}`
    );
  }
  parameters.forEach((param) => {
    if (filterPanelFormElements[param]) {
      url = url.concat(
        `&${param}=${encodeURIComponent(filterPanelFormElements[param])}`
      );
    }
  });
  return useGetList<Order>(
    url,
    [
      `${Paths.Order}/query`,
      filterPanelFormElements.after,
      filterPanelFormElements.before,
      filterPanelFormElements.discount,
      filterPanelFormElements.createdBy,
      filterPanelFormElements.preparedBy,
      filterPanelFormElements.deliveredBy,
      filterPanelFormElements.cancelledBy,
      filterPanelFormElements.status,
      filterPanelFormElements.category,
      filterPanelFormElements.location,
      filterPanelFormElements.stockLocation,
      filterPanelFormElements.item,
      filterPanelFormElements.hasTaxNumberCompanyName,
      filterPanelFormElements.salesChannel,
      category,
    ],
    true,
    { enabled }
  );
}
export function useGetIkasPickUpOrders(category?: number[]) {
  const { ikasPickUpFilterPanelFormElements } = useOrderContext();
  let url = `${baseUrl}/query?after=${ikasPickUpFilterPanelFormElements.after}&isIkasPickUp=true`;
  const parameters = [
    "before",
    "discount",
    "createdBy",
    "preparedBy",
    "deliveredBy",
    "cancelledBy",
    "status",
    "location",
  ];
  if (category || ikasPickUpFilterPanelFormElements.category !== "") {
    url = url.concat(
      `&category=${category || ikasPickUpFilterPanelFormElements.category}`
    );
  }
  parameters.forEach((param) => {
    if (ikasPickUpFilterPanelFormElements[param]) {
      url = url.concat(
        `&${param}=${encodeURIComponent(
          ikasPickUpFilterPanelFormElements[param]
        )}`
      );
    }
  });
  return useGetList<Order>(
    url,
    [
      `${Paths.Order}/ikas-pick-up/query`,
      `${Paths.Order}`,

      ikasPickUpFilterPanelFormElements.after,
      ikasPickUpFilterPanelFormElements.before,
      ikasPickUpFilterPanelFormElements.discount,
      ikasPickUpFilterPanelFormElements.createdBy,
      ikasPickUpFilterPanelFormElements.preparedBy,
      ikasPickUpFilterPanelFormElements.deliveredBy,
      ikasPickUpFilterPanelFormElements.cancelledBy,
      ikasPickUpFilterPanelFormElements.status,
      ikasPickUpFilterPanelFormElements.category,
      ikasPickUpFilterPanelFormElements.location,
    ],
    true
  );
}
export function useGetShopifyPickUpOrders(category?: number[]) {
  const { shopifyPickUpFilterPanelFormElements } = useOrderContext();
  let url = `${baseUrl}/query?after=${shopifyPickUpFilterPanelFormElements.after}&isShopifyPickUp=true`;
  const parameters = [
    "before",
    "discount",
    "createdBy",
    "preparedBy",
    "deliveredBy",
    "cancelledBy",
    "status",
    "location",
    "item",
  ];
  if (category || shopifyPickUpFilterPanelFormElements.category !== "") {
    url = url.concat(
      `&category=${category || shopifyPickUpFilterPanelFormElements.category}`
    );
  }
  parameters.forEach((param) => {
    if (shopifyPickUpFilterPanelFormElements[param]) {
      url = url.concat(
        `&${param}=${encodeURIComponent(
          shopifyPickUpFilterPanelFormElements[param]
        )}`
      );
    }
  });
  return useGetList<Order>(
    url,
    [
      `${Paths.Order}/shopify-pick-up/query`,
      `${Paths.Order}`,

      shopifyPickUpFilterPanelFormElements.after,
      shopifyPickUpFilterPanelFormElements.before,
      shopifyPickUpFilterPanelFormElements.discount,
      shopifyPickUpFilterPanelFormElements.createdBy,
      shopifyPickUpFilterPanelFormElements.preparedBy,
      shopifyPickUpFilterPanelFormElements.deliveredBy,
      shopifyPickUpFilterPanelFormElements.cancelledBy,
      shopifyPickUpFilterPanelFormElements.status,
      shopifyPickUpFilterPanelFormElements.category,
      shopifyPickUpFilterPanelFormElements.location,
      shopifyPickUpFilterPanelFormElements.item,
    ],
    true
  );
}

export function useGetPreOrders() {
  const { preOrderFilterPanelFormElements } = useOrderContext();
  let url = `${baseUrl}/query?after=${preOrderFilterPanelFormElements.after}&isPreOrder=true`;
  const parameters = [
    "before",
    "discount",
    "createdBy",
    "preparedBy",
    "deliveredBy",
    "cancelledBy",
    "status",
    "location",
  ];
  parameters.forEach((param) => {
    if (preOrderFilterPanelFormElements[param]) {
      url = url.concat(
        `&${param}=${encodeURIComponent(
          preOrderFilterPanelFormElements[param]
        )}`
      );
    }
  });
  return useGetList<Order>(
    url,
    [
      `${Paths.Order}/pre-order/query`,
      `${Paths.Order}`,

      preOrderFilterPanelFormElements.after,
      preOrderFilterPanelFormElements.before,
      preOrderFilterPanelFormElements.discount,
      preOrderFilterPanelFormElements.createdBy,
      preOrderFilterPanelFormElements.preparedBy,
      preOrderFilterPanelFormElements.deliveredBy,
      preOrderFilterPanelFormElements.cancelledBy,
      preOrderFilterPanelFormElements.status,
      preOrderFilterPanelFormElements.location,
    ],
    true
  );
}

export function usePreOrderMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const queryKeyPrefix = [`${Paths.Order}/pre-order/query`];

  const { mutate: updateSimpleOrder, isPending } = useMutation({
    mutationFn: ({ id, updates }: { id: number; updates: Partial<Order> }) =>
      patch<Partial<Order>, Order>({
        path: `${Paths.Order}/simple/${id}`,
        payload: updates,
      }),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: queryKeyPrefix });

      const snapshots = queryClient
        .getQueriesData<Order[]>({ queryKey: queryKeyPrefix })
        .map(([key, data]) => ({ key, data }));

      queryClient.setQueriesData<Order[]>({ queryKey: queryKeyPrefix }, (old) =>
        old?.map((order) =>
          order._id === id ? { ...order, ...updates } : order
        ) ?? []
      );

      return { snapshots };
    },
    onSuccess: (_data, variables) => {
      if (variables.updates.isShipped === true) {
        toast.success(t("Order marked as shipped"));
      } else if (variables.updates.isShipped === false) {
        toast.success(t("Order marked as unshipped"));
      } else {
        toast.success(t("Order updated successfully"));
      }
    },
    onError: (_err, _variables, context) => {
      context?.snapshots?.forEach(({ key, data }) => {
        queryClient.setQueryData(key, data);
      });
      const message =
        (_err as any)?.response?.data?.message ?? t("An unexpected error occurred");
      toast.error(message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyPrefix });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/query`],
      });
      queryClient.invalidateQueries({
        queryKey: [`${Paths.Order}/collection/query`],
      });
    },
  });

  return { updateSimpleOrder, isPending };
}

export type PreOrderShipmentRequest = {
  _id: number;
  orderIds: number[];
  created?: { shopifyOrderId: string; shipmentOrderNumber: string }[];
  failed?: { shopifyOrderId: string; message: string }[];
};

export function usePreOrderShipmentMutation() {
  const { createItem: createPreOrderShipment } =
    useMutationApi<PreOrderShipmentRequest>({
      baseQuery: `${Paths.Order}/pre-order-shipment`,
      isAdditionalInvalidate: true,
      additionalInvalidates: [[`${Paths.Order}/pre-order/query`]],
    });
  return { createPreOrderShipment };
}

export function createOrderForDiscount(payload: CreateOrderForDiscountPayload) {
  return post<CreateOrderForDiscountPayload, Order>({
    path: `${Paths.Order}/create_order_for_discount`,
    payload,
  });
}
// Ödeme ekranı masanın siparişlerini masa kartından açılınca bugünün
// siparişlerinden, Masalar sayfasından açılınca masanın kendi listesinden
// okur. İndirim değişince ya da sipariş başka masaya taşınınca ikisi de
// yenilenir; socket'e bel bağlanmaz.
const refreshPaymentScreenOrders = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/table`] });
  queryClient.invalidateQueries({ queryKey: [`${Paths.Order}/today`] });
};
export function useCreateOrderForDiscountMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: createOrderForDiscount,
    onSettled: () => refreshPaymentScreenOrders(queryClient),
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function cancelOrderForDiscount(payload: CancelOrderForDiscount) {
  return post<CancelOrderForDiscount, Order>({
    path: `${Paths.Order}/cancel_discount`,
    payload,
  });
}
export function useCancelOrderForDiscountMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: cancelOrderForDiscount,
    onSettled: () => refreshPaymentScreenOrders(queryClient),
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}

export function useGetTodayOrders() {
  const { selectedDate } = useDateContext();
  return useGetList<Order>(
    `${baseUrl}/today?after=${selectedDate}`,
    [`${baseUrl}/today`, selectedDate],
    false, // isStaleTimeZero - keep staleTime as Infinity
    {
      refetchOnWindowFocus: true,
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  );
}

export function useGetDailySummary(date: string, location: number) {
  return useGet<DailySummary>(
    `${baseUrl}/daily-summary?date=${date}&location=${location}`,
    [`${baseUrl}/daily-summary`, date, location],
    true
  );
}

export function useGetGivenDateOrders() {
  const { todaysOrderDate } = useOrderContext();
  return useGetList<Order>(`${baseUrl}/today?after=${todaysOrderDate}`, [
    `${baseUrl}/today`,
    todaysOrderDate,
  ]);
}

export function createOrderForDivide(payload: CreateOrderForDivide) {
  return post<CreateOrderForDivide, Order>({
    path: `${Paths.Order}/divide`,
    payload,
  });
}
export function useCreateOrderForDivideMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: createOrderForDivide,
    onMutate: async (payload) => {
      if (!payload.tableId) {
        return;
      }
      const queryKey = [`${Paths.Order}/table`, payload.tableId];
      await queryClient.cancelQueries({ queryKey });
      const previousTableOrders =
        queryClient.getQueryData<Order[]>(queryKey) || [];
      const finalTableOrders: Order[] = [];

      previousTableOrders.forEach((order) => {
        const dividedOrder = payload.orders.find(
          (o) => o.orderId === order._id
        );

        if (dividedOrder) {
          const remainingQuantity =
            dividedOrder.totalQuantity - dividedOrder.selectedQuantity;

          // Seçilen kısım - id: 0
          finalTableOrders.push({
            ...order,
            _id: 0,
            quantity: dividedOrder.selectedQuantity,
            paidQuantity: 0,
          });

          // Kalan kısım - orijinal ID
          if (remainingQuantity > 0) {
            finalTableOrders.push({
              ...order,
              quantity: remainingQuantity,
            });
          }
        } else {
          finalTableOrders.push(order);
        }
      });

      queryClient.setQueryData<Order[]>(queryKey, finalTableOrders);

      return { previousTableOrders, queryKey };
    },
    onSettled: (_data, _error, _payload, context) => {
      if (context?.queryKey) {
        void queryClient.invalidateQueries({ queryKey: context.queryKey });
      }
    },
    onError: (_err: unknown, _payload, context) => {
      if (context?.previousTableOrders && context?.queryKey) {
        queryClient.setQueryData<Order[]>(
          context.queryKey,
          context.previousTableOrders
        );
      }

      const errorMessage =
        (_err as any)?.response?.data?.message ||
        t("An unexpected error occurred");
      setTimeout(() => toast.error(errorMessage), 200);
    },
  });
}
export function useGetCategorySummary(
  category?: number,
  location?: number,
  upperCategory?: number
) {
  let url = `${Paths.Order}/category_summary?category=${category}`;
  if (location) {
    url = url.concat(`&location=${location}`);
  }
  if (upperCategory) {
    url = url.concat(`&upperCategory=${upperCategory}`);
  }
  return useGetList<{ month: string; total: number }>(
    url,
    [url, category, location, upperCategory],
    true
  );
}

export function useGetCategorySummaryCompare(
  primaryAfter: string,
  primaryBefore: string,
  secondaryAfter: string,
  secondaryBefore: string,
  granularity: "daily" | "monthly",
  location?: number,
  upperCategory?: number,
  category?: number
) {
  let url = `${Paths.Order}/category_summary/compare?primaryAfter=${primaryAfter}&primaryBefore=${primaryBefore}&secondaryAfter=${secondaryAfter}&secondaryBefore=${secondaryBefore}&granularity=${granularity}`;

  if (location !== undefined && location !== null) {
    url = url.concat(`&location=${location}`);
  }
  if (upperCategory !== undefined && upperCategory !== null) {
    url = url.concat(`&upperCategory=${upperCategory}`);
  }
  if (category !== undefined && category !== null) {
    url = url.concat(`&category=${category}`);
  }

  return useGet<CategorySummaryCompareResponse>(
    url,
    [
      `${Paths.Order}/category_summary/compare`,
      primaryAfter,
      primaryBefore,
      secondaryAfter,
      secondaryBefore,
      granularity,
      location,
      upperCategory,
      category,
    ],
    true
  );
}
export function useGetPopularDiscounts() {
  return useGetList<PopularDiscounts>(`${baseUrl}/popular-discounts`, [
    `${baseUrl}/popular-discounts`,
  ]);
}

export function useGetPopularItemsLast30Days() {
  const { selectedLocationId } = useLocationContext();
  const url = `${baseUrl}/popular-items-last-30-days?location=${selectedLocationId}`;
  return useGetList<PopularOrderItemLast30Days>(url, [
    `${baseUrl}/popular-items-last-30-days`,
    selectedLocationId,
  ]);
}

export function useGetItemPlatformSummary(itemId?: number | string) {
  return useGet<ItemPlatformSummaryResponse>(
    itemId ? `${baseUrl}/item/${itemId}/platform-summary` : "",
    [`${baseUrl}/item`, itemId, "platform-summary"],
    true,
    { enabled: Boolean(itemId) }
  );
}

export function useGetItemPlatformOrders(
  itemId: number | string | undefined,
  platform: ItemPlatformKey,
  page: number,
  enabled: boolean
) {
  const limit = 20;
  return useGet<ItemPlatformOrdersResponse>(
    itemId
      ? `${baseUrl}/item/${itemId}/platform-orders?platform=${platform}&page=${page}&limit=${limit}`
      : "",
    [`${baseUrl}/item`, itemId, "platform-orders", platform, page, limit],
    true,
    { enabled: Boolean(itemId) && enabled }
  );
}
