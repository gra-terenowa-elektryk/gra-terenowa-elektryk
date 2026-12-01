import { apiFetch } from './client';
import type {
  Game,
  GameCreateBody,
  GameDetail,
  GameListResponse,
  GameMetadataUpdate,
  GameScoringUpdate,
  GameStatus,
} from './types';

export type ListGamesParams = {
  status?: GameStatus;
  q?: string;
  page?: number;
  per_page?: number;
};

export async function listGames(
  params: ListGamesParams = {},
): Promise<GameListResponse> {
  const search = new URLSearchParams();
  if (params.status) {
    search.set('status', params.status);
  }
  if (params.q) {
    search.set('q', params.q);
  }
  if (params.page) {
    search.set('page', String(params.page));
  }
  if (params.per_page) {
    search.set('per_page', String(params.per_page));
  }
  const query = search.toString();
  return apiFetch<GameListResponse>(`/games${query ? `?${query}` : ''}`);
}

export async function createGame(body: GameCreateBody): Promise<Game> {
  return apiFetch<Game>('/games', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getGame(gameId: string): Promise<GameDetail> {
  return apiFetch<GameDetail>(`/games/${gameId}`);
}

export async function updateGameMetadata(
  gameId: string,
  body: GameMetadataUpdate,
): Promise<Game> {
  return apiFetch<Game>(`/games/${gameId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function updateGameScoring(
  gameId: string,
  body: GameScoringUpdate,
): Promise<Game> {
  return apiFetch<Game>(`/games/${gameId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function publishGame(gameId: string): Promise<Game> {
  return apiFetch<Game>(`/games/${gameId}/publish`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function revertGameToDraft(gameId: string): Promise<Game> {
  return apiFetch<Game>(`/games/${gameId}/revert-to-draft`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}