import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { get, patch, UpdatePayload } from ".";
import { Game } from "../../types";
import { Paths, useGet, useGetList, useMutationApi } from "./factory";

const BASE_URL = `/games`;

export type MinimalGame = Pick<Game, "_id" | "name">;

export type GameWithGameplayCount = Game & {
  gameplayCount: number;
  knownUserCount: number;
};

export type RequestedGameRequest = {
  email: string;
  requestedAt: string;
};

export type RequestedGame = {
  _id: string;
  name: string;
  normalizedName: string;
  bggGameId?: number;
  totalRequestCount: number;
  requestList: RequestedGameRequest[];
  createdAt?: string;
  updatedAt?: string;
  status?: "requested" | "deleted" | "available";
};

export type RequestedGameStatus = NonNullable<RequestedGame["status"]>;

export function useGameMutations() {
  const {
    deleteItem: deleteGame,
    updateItem: updateGame,
    createItem: createGame,
  } = useMutationApi<Game>({
    baseQuery: Paths.Games,
  });
  // BGG'de kaydı olmayan oyunlar; _id'yi backend verir
  const { createItem: createManualGame } = useMutationApi<Game>({
    baseQuery: `${Paths.Games}/manual`,
    queryKey: [Paths.Games],
  });

  return { deleteGame, updateGame, createGame, createManualGame };
}

function updateRequestedGameRequest({
  id,
  updates,
}: UpdatePayload<RequestedGame>) {
  return patch<Partial<RequestedGame>, RequestedGame>({
    path: `${BASE_URL}/requested/${id}`,
    payload: updates,
  });
}

export function useRequestedGameMutations() {
  const queryClient = useQueryClient();
  const { mutate: updateRequestedGame } = useMutation({
    mutationFn: updateRequestedGameRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BASE_URL, "requested"] });
    },
  });

  return { updateRequestedGame };
}

export function useGetGames() {
  return useGetList<Game>(Paths.Games);
}
export function useGetGamesMinimal() {
  return useGetList<MinimalGame>(`${Paths.Games}/minimal`);
}

export function useGetGamesSortedByGameplayCount(
  startDate?: string,
  endDate?: string
) {
  const params = new URLSearchParams();
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  const query = params.toString();
  const url = `${Paths.Games}/sorted-by-gameplay-count${
    query ? `?${query}` : ""
  }`;

  return useGetList<GameWithGameplayCount>(
    url,
    [Paths.Games, "sorted-by-gameplay-count", startDate, endDate],
    true
  );
}

export function useGetGameDetails(gameId: number) {
  const getGameDetailsQuery = `${BASE_URL}/details/${gameId}`;
  const queryKey = [BASE_URL, "details", gameId];
  const { isLoading, error, data, isFetching } = useQuery({
    queryKey,
    queryFn: () => get<Game>({ path: getGameDetailsQuery }),
    refetchOnWindowFocus: false,
  });
  return {
    isLoading,
    error,
    gameDetails: data,
    isFetching,
  };
}

export function useGetRequestedGames(status?: RequestedGameStatus) {
  const requestedGamesUrl = `${BASE_URL}/requested`;
  const params = new URLSearchParams();

  if (status) {
    params.set("status", status);
  }

  const queryString = params.toString();
  const url = queryString
    ? `${requestedGamesUrl}?${queryString}`
    : requestedGamesUrl;

  return useGetList<RequestedGame>(url, [
    BASE_URL,
    "requested",
    status ?? "all",
  ]);
}

export type GameWhereabouts = {
  game: Pick<Game, "_id" | "name" | "thumbnail">;
  // Active inventory boxes; a library game without boxes counts as one.
  copies: number;
  fromInventory: boolean;
  boxesByLocation: { name: string; count: number }[];
  playing: {
    tableName?: string;
    activityTableName?: string;
    startHour: string;
    mentor?: string;
    playerCount?: number;
  }[];
  free: number;
};

// How many copies of the game the cafe has and which tables play them.
export function useGetGameWhereabouts(gameId?: number, location?: number) {
  const path = `${Paths.Games}/${gameId}/whereabouts?location=${location}`;
  return useGet<GameWhereabouts>(
    path,
    [Paths.Games, "whereabouts", gameId, location],
    true,
    { enabled: !!gameId && !!location }
  );
}
