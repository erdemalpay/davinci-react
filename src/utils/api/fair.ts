import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { post } from ".";
import { Fair, FairItem, Order, OrderCollection } from "../../types";
import { getApiErrorMessage } from "../getApiErrorMessage";
import { Paths, useGetList, useMutationApi } from "./factory";

const baseUrl = Paths.Fairs;

export type FairForm = { name: string };

export function useGetFairs() {
  return useGetList<Fair>(baseUrl);
}

// Fuarın bütün günlerinin siparişleri
export function useGetFairOrders(locationId: number) {
  return useGetList<Order>(
    `${Paths.Order}/query?location=${locationId}`,
    [`${Paths.Order}/fair`, locationId],
    true
  );
}

export function useGetFairCollections(locationId: number) {
  return useGetList<OrderCollection>(
    `${Paths.Order}/collection/query?location=${locationId}`,
    [`${Paths.Order}/collection/fair`, locationId],
    true
  );
}

export function useFairMutations() {
  const {
    createItem: createFair,
    updateItem: updateFair,
    deleteItem: deleteFair,
  } = useMutationApi<Fair & FairForm>({
    baseQuery: baseUrl,
  });
  return { createFair, updateFair, deleteFair };
}

// Fuar ve stok sorgularını backend'in fairChanged ve stockChanged olayları tazeler
export function useFairActions() {
  const { t } = useTranslation();

  // Mesaj Türkçe gelir ve ürün adı taşır; t() adı ":" işaretinden böler
  const onError = (error: unknown) => {
    toast.error(getApiErrorMessage(error, t("An unexpected error occurred")));
  };

  const { mutate: addFairItems, isPending: isAdding } = useMutation({
    mutationFn: ({ fairId, items }: { fairId: number; items: FairItem[] }) =>
      post({ path: `${baseUrl}/${fairId}/items`, payload: { items } }),
    onError,
    onSuccess: () => toast.success(t("Products moved to the fair")),
  });

  const { mutate: finishFair, isPending: isFinishing } = useMutation({
    mutationFn: (fairId: number) =>
      post({ path: `${baseUrl}/${fairId}/finish`, payload: {} }),
    onError,
    onSuccess: () => toast.success(t("Fair finished")),
  });

  return { addFairItems, isAdding, finishFair, isFinishing };
}
