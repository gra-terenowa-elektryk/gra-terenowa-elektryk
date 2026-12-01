import { apiFetch } from './client';
import type {
  LobbyDetailSchema,
  LobbyListItem,
  LobbySchema,
  LobbySchemaStatus,
  TeamAdminSchema,
} from './model';

export type LobbyStatus = LobbySchemaStatus;
export type Lobby = LobbySchema;
export type { LobbyListItem };
export type LobbyDetail = LobbyDetailSchema;
export type TeamAdmin = TeamAdminSchema;

export async function listGameLobbies(
  gameId: string,
  status?: LobbyStatus,
): Promise<LobbyListItem[]> {
  const q = status ? `?status=${status}` : '';
  const res = await apiFetch<{ data: LobbyListItem[] }>(
    `/games/${gameId}/lobbies${q}`,
  );
  return res.data;
}

export async function createLobby(gameId: string): Promise<Lobby> {
  return apiFetch<Lobby>(`/games/${gameId}/lobbies`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function getLobby(lobbyId: string): Promise<LobbyDetail> {
  return apiFetch<LobbyDetail>(`/lobbies/${lobbyId}`);
}

export async function startLobby(lobbyId: string): Promise<Lobby> {
  return apiFetch<Lobby>(`/lobbies/${lobbyId}/start`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function finishLobby(lobbyId: string): Promise<Lobby> {
  return apiFetch<Lobby>(`/lobbies/${lobbyId}/finish`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function listLobbyTeams(lobbyId: string): Promise<TeamAdmin[]> {
  const res = await apiFetch<{ data: TeamAdmin[] }>(
    `/lobbies/${lobbyId}/teams`,
  );
  return res.data;
}

export async function kickTeam(
  lobbyId: string,
  teamId: string,
): Promise<TeamAdmin> {
  return apiFetch<TeamAdmin>(`/lobbies/${lobbyId}/teams/${teamId}/kick`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function blockTeam(
  lobbyId: string,
  teamId: string,
): Promise<TeamAdmin> {
  return apiFetch<TeamAdmin>(`/lobbies/${lobbyId}/teams/${teamId}/block`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function removeTeam(
  lobbyId: string,
  teamId: string,
): Promise<void> {
  await apiFetch<void>(`/lobbies/${lobbyId}/teams/${teamId}`, {
    method: 'DELETE',
  });
}