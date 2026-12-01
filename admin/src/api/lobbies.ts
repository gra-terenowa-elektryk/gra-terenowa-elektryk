import { apiFetch } from './client';

export type LobbyStatus = 'waiting' | 'active' | 'finished';

export type Lobby = {
  id: string;
  game_id: string;
  join_code: string;
  status: LobbyStatus;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type LobbyListItem = Lobby & {
  team_count: number;
};

export type LobbyDetail = Lobby & {
  team_count: number;
  active_team_count: number;
  finished_team_count: number;
};

export type TeamAdmin = {
  id: string;
  team_name: string;
  origin: 'resident' | 'visitor';
  points_to_visit: number;
  status: 'active' | 'kicked' | 'blocked';
  play_status: 'lobby' | 'ready' | 'playing' | 'finished';
  score: number;
  current_index: number;
  last_synced_at: string | null;
  joined_at: string;
  route: string[];
  current_clues_used: number;
};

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
  const res = await apiFetch<{ data: TeamAdmin[] }>(`/lobbies/${lobbyId}/teams`);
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