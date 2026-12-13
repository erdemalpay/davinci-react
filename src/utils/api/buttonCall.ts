import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { post } from ".";
import { useDateContext } from "../../context/Date.context";
import { useLocationContext } from "../../context/Location.context";
import { ButtonCallType } from "../../types";
import { getServerBreakWarning } from "../breakWarningRequired";
import {
  AssignmentEvent,
  ButtonCall,
  DeclineReasonEnum,
  FormElementsState,
  UnmetExplanationRequest,
} from "./../../types/index";
import { Paths, useGet, useGetList, useMutationApi } from "./factory";
export interface ButtonCallsPayload {
  data: ButtonCall[];
  totalNumber: number;
  totalPages: number;
  page: number;
  limit: number;
}

interface UpdateButtonCallPayload {
  location: number;
  tableName: string;
  hour: string;
  type?: string;
  // Closes this very call (the bar's order ready calls share table 44).
  id?: string;
}

const baseUrl = `${Paths.ButtonCalls}`;

export function useButtonCallMutations() {
  const queryClient = useQueryClient();
  const {
    deleteItem,
    updateItem: updateButtonCall,
    createItem: createButtonCall,
  } = useMutationApi<ButtonCall>({
    baseQuery: baseUrl,
  });

  // Backend silmede olay yayınlamıyor; listeler silme bitince yenilenir
  const deleteButtonCall = (id: number | string) =>
    deleteItem(id, {
      onSettled: () => queryClient.invalidateQueries({ queryKey: [baseUrl] }),
    });

  return { deleteButtonCall, updateButtonCall, createButtonCall };
}

export function useGetActiveButtonCalls(type = ButtonCallType.ACTIVE) {
  const { selectedLocationId } = useLocationContext();
  const { selectedDate } = useDateContext();
  return useGetList<ButtonCall>(
    `${Paths.ButtonCalls}?location=${selectedLocationId}&date=${selectedDate}&type=${type}`,
    [`${Paths.ButtonCalls}`, selectedLocationId, selectedDate, type]
  );
}
export function useGetButtonCalls() {
  return useGetList<ButtonCall>(Paths.ButtonCalls);
}

export function useGetQueryButtonCalls(
  page: number,
  limit: number,
  filters: FormElementsState
) {
  const parts = [
    `page=${page}`,
    `limit=${limit}`,
    filters.location && `location=${filters.location}`,
    filters.cancelledBy.length > 0 &&
      `cancelledBy=${filters.cancelledBy.join(",")}`,
    filters.tableName && `tableName=${filters.tableName}`,
    filters.date && `date=${filters.date}`,
    filters.before && `before=${filters.before}`,
    filters.after && `after=${filters.after}`,
    filters.type.length > 0 && `type=${filters.type.join(",")}`,
    filters.sort && `sort=${filters.sort}`,
    filters.asc !== undefined && `asc=${filters.asc}`,
    filters.search && `search=${filters.search.trim()}`,
  ];

  const queryString = parts.filter(Boolean).join("&");
  const url = `${baseUrl}/query?${queryString}`;

  // Anahtarın ilk elemanı taban adres: buttonCallChanged olayı ve silme bu listeyi yenileyebilsin
  return useGet<ButtonCallsPayload>(
    url,
    [baseUrl, url, page, limit, filters],
    true
  );
}

export function finishButtonCall({
  location,
  tableName,
  hour,
  type,
  id,
}: UpdateButtonCallPayload): Promise<ButtonCall> {
  return post<UpdateButtonCallPayload, ButtonCall>({
    path: `${Paths.ButtonCalls}/close-from-panel`,
    payload: {
      location: location,
      tableName: tableName,
      hour: hour,
      type: type,
      ...(id && { id }),
    },
  });
}
export function startButtonCall({
  location,
  tableName,
  hour,
  type,
}: UpdateButtonCallPayload): Promise<ButtonCall> {
  return post<UpdateButtonCallPayload, ButtonCall>({
    path: Paths.ButtonCalls,
    payload: {
      location: location,
      tableName: tableName,
      hour: hour,
      type: type,
    },
  });
}
export function useStartButtonCallMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: startButtonCall,
    onError: (_err: any) => {
      const errorMessage =
        _err?.response?.data?.message || "An unexpected error occurred";
      setTimeout(() => toast.error(errorMessage), 200);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [Paths.ButtonCalls] });
    },
  });
}
export function useFinishButtonCallMutation() {
  const { selectedLocationId } = useLocationContext();
  const { selectedDate } = useDateContext();
  const queryClient = useQueryClient();
  const queryKey = [Paths.ButtonCalls, selectedLocationId, selectedDate];

  return useMutation({
    mutationFn: finishButtonCall,
    // We are updating visits query data with new visit
    onMutate: async ({ tableName }) => {
      // Cancel any outgoing refetches (so they don't overwrite our optimistic update)
      await queryClient.cancelQueries({ queryKey });

      // Snapshot the previous value
      const previousButtonCalls =
        queryClient.getQueryData<ButtonCall[]>(queryKey) || [];

      const updatedButtonCalls = [...previousButtonCalls];

      for (let i = 0; i < updatedButtonCalls.length; i++) {
        if (updatedButtonCalls[i].tableName === tableName) {
          updatedButtonCalls[i] = {
            ...updatedButtonCalls[i],
          };
        }
      }

      // Optimistically update to the new value
      queryClient.setQueryData(queryKey, updatedButtonCalls);

      // Return a context object with the snapshotted value
      return { previousButtonCalls };
    },
    // If the mutation fails, use the context returned from onMutate to roll back
    onError: (_err: any, _newButtonCall, context) => {
      const previousButtonCallContext = context as {
        previousButtonCalls: ButtonCall[];
      };
      if (previousButtonCallContext?.previousButtonCalls) {
        const { previousButtonCalls } = previousButtonCallContext;
        queryClient.setQueryData<ButtonCall[]>(queryKey, previousButtonCalls);
      }
      const errorMessage =
        _err?.response?.data?.message || "An unexpected error occurred";
      setTimeout(() => toast.error(errorMessage), 200);
    },
    // Always refetch after error or success:
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

export interface DeclineButtonCallPayload {
  id: string;
  reason: DeclineReasonEnum;
  // Required for DeclineReasonEnum.OTHER.
  note?: string;
  // The game the game master doesn't know, when the call has none.
  game?: number;
  // Going on a break after confirming the break warning.
  breakWarningConfirmed?: boolean;
}

function declineButtonCall({
  id,
  reason,
  note,
  game,
  breakWarningConfirmed,
}: DeclineButtonCallPayload) {
  return post<
    {
      reason: DeclineReasonEnum;
      note?: string;
      game?: number;
      breakWarningConfirmed?: boolean;
    },
    ButtonCall
  >({
    path: `${Paths.ButtonCalls}/${id}/decline`,
    payload: {
      reason,
      ...(note && { note }),
      ...(game !== undefined && { game }),
      ...(breakWarningConfirmed && { breakWarningConfirmed }),
    },
  });
}

function claimButtonCall(id: string) {
  return post<Record<string, never>, ButtonCall>({
    path: `${Paths.ButtonCalls}/${id}/claim`,
    payload: {},
  });
}

function useAssignmentMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<ButtonCall>
) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn,
    onError: (err: AxiosError<{ message?: string }>) => {
      // The caller asks "still take a break?" and retries.
      if (getServerBreakWarning(err)) return;
      const errorMessage =
        err?.response?.data?.message || "An unexpected error occurred";
      setTimeout(() => toast.error(t(errorMessage)), 200);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [Paths.ButtonCalls] });
    },
  });
}

// The assigned game master can't go; the API assigns the next person.
export function useDeclineButtonCallMutation() {
  return useAssignmentMutation(declineButtonCall);
}

export function useClaimButtonCallMutation() {
  return useAssignmentMutation(claimButtonCall);
}

export function useGetUnmetExplanationRequests(filters: FormElementsState) {
  const params = new URLSearchParams();
  if (filters.location) params.set("location", String(filters.location));
  if (filters.after) params.set("after", filters.after);
  if (filters.before) params.set("before", filters.before);
  const path = `${Paths.ButtonCalls}/unmet-explanation-requests`;
  return useGetList<UnmetExplanationRequest>(
    `${path}?${params.toString()}`,
    [path, filters.location, filters.after, filters.before],
    true
  );
}

export function useGetAssignmentEvents(filters: FormElementsState) {
  const params = new URLSearchParams();
  if (filters.location) params.set("location", String(filters.location));
  if (filters.after) params.set("after", filters.after);
  if (filters.before) params.set("before", filters.before);
  const path = `${Paths.ButtonCalls}/assignment-events`;
  return useGetList<AssignmentEvent>(
    `${path}?${params.toString()}`,
    [path, filters.location, filters.after, filters.before],
    true
  );
}
