import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { post } from ".";
import { Break, CreateBreakDto, FormElementsState } from "../../types";
import { getServerBreakWarning } from "../breakWarningRequired";
import { Paths, useGet, useMutationApi } from "./factory";

const breakBaseUrl = `${Paths.Breaks}`;

export interface BreakAll extends Break {
  duration: number;
  dailyDuration: number;
}
export interface BreakPayload {
  data: BreakAll[];
  totalNumber: number;
  totalPages: number;
  page: number;
  limit: number;
}

export interface BreakQueryParams {
  user?: string;
  location?: number;
  date?: string;
  after?: string;
  before?: string;
  page?: number;
  limit?: number;
  sort?: string;
  asc?: number;
}

// Get all breaks with filters
export const useGetBreaks = (
  page = 1,
  limit = 10,
  filters?: BreakQueryParams & FormElementsState
) => {
  const parts = [
    `page=${page}`,
    `limit=${limit}`,
    filters?.user && `user=${filters.user}`,
    filters?.location && `location=${filters.location}`,
    filters?.date && `date=${String(filters.date)}`,
    filters?.after && `after=${filters.after}`,
    filters?.before && `before=${filters.before}`,
    filters?.sort && `sort=${filters.sort}`,
    filters?.asc !== undefined && `asc=${filters.asc}`,
    filters?.search && `search=${filters.search}`,
  ];
  const queryString = parts.filter(Boolean).join("&");
  return useGet<BreakPayload>(
    `${breakBaseUrl}?${queryString}`,
    [breakBaseUrl, page, limit, filters],
    true
  );
};

// Get break by ID
export const useGetBreak = (id: string) => {
  return useGet<Break>(`${breakBaseUrl}/${id}`, [breakBaseUrl, id], true);
};

// A missed refresh would show someone on a break until the next break change.
const ACTIVE_BREAKS_RETRY = 4;

// Get breaks by location (active breaks only)
export const useGetBreaksByLocation = (location: number) => {
  return useGet<Break[]>(
    `${breakBaseUrl}/location/${location}`,
    [breakBaseUrl, "location", location],
    true,
    { retry: ACTIVE_BREAKS_RETRY }
  );
};

// Get breaks by date (active breaks only)
export const useGetBreaksByDate = (date: string, enabled?: boolean) => {
  return useGet<Break[]>(
    `${breakBaseUrl}/date/${date}`,
    [breakBaseUrl, "date", date],
    true,
    {
      retry: ACTIVE_BREAKS_RETRY,
      ...(enabled !== undefined && { enabled }),
    }
  );
};

// Minutes per person per state (busy states, explaining, middleman) on a day.
export interface StaffStateSummary {
  user: string;
  // Keyed by BreakTypeEnum, plus EXPLAINING and MIDDLEMAN.
  minutes: Record<string, number>;
  totalMinutes: number;
}

export const useGetStaffStateSummary = (date: string, location?: number) => {
  const query = new URLSearchParams({ date });
  if (location) query.set("location", String(location));
  return useGet<StaffStateSummary[]>(
    `${breakBaseUrl}/state-summary?${query.toString()}`,
    [breakBaseUrl, "state-summary", date, location],
    true
  );
};

// The signed-in person's daily break allowance and the minutes used of it
// with breaks already ended on `date`; the break in progress is not counted.
export interface BreakDailyAllowance {
  limitMinutes: number;
  usedMinutes: number;
}

export const useGetBreakDailyAllowance = (date: string, enabled: boolean) => {
  return useGet<BreakDailyAllowance>(
    `${breakBaseUrl}/daily-allowance?date=${date}`,
    [breakBaseUrl, "daily-allowance", date],
    true,
    { enabled }
  );
};

// Break mutations
// Starting a break or busy state. When the API asks for the break warning
// to be confirmed, no error is shown: the caller asks (see
// getServerBreakWarning) and retries with breakWarningConfirmed.
export function useStartBreakMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (payload: CreateBreakDto) =>
      post<CreateBreakDto, Break>({ path: breakBaseUrl, payload }),
    onError: (error: unknown) => {
      if (getServerBreakWarning(error)) return;
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "An unexpected error occurred";
      setTimeout(() => toast.error(t(message)), 200);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [breakBaseUrl] });
    },
  });
}

export const useBreakMutations = () => {
  const { createItem, updateItem, deleteItem } = useMutationApi<Break>({
    baseQuery: breakBaseUrl,
    queryKey: [breakBaseUrl],
  });

  return {
    createBreak: createItem,
    updateBreak: updateItem,
    deleteBreak: deleteItem,
  };
};
