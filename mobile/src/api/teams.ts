import { apiFetch } from './client';

export type TeamPublic = {
  id: string;
  team_name: string;
  origin: 'resident' | 'visitor';
  points_to_visit: number;
  status: string;
  play_status: 'lobby' | 'ready' | 'playing' | 'finished';
  score: number;
  current_index: number;
};

export type LobbyTeamView = {
  id: string;
  status: 'waiting' | 'active' | 'finished';
  game_title: string;
  welcome_text: string;
  rules_text: string;
};

export type TeamSession = {
  team: TeamPublic;
  lobby: LobbyTeamView;
  checkpoint_count: number;
};

export type GamePackResponse = {
  data: {
    team: TeamPublic;
    scoring: Record<string, number>;
    steps: unknown[];
  };
};

export type JoinBody = {
  join_code: string;
  team_name: string;
  origin: 'resident' | 'visitor';
  points_to_visit: number;
};

export async function joinTeam(body: JoinBody) {
  return apiFetch<{
    data: {
      access_token: string;
      team: TeamPublic;
      lobby: LobbyTeamView;
    };
  }>('/teams/join', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getSession(token: string) {
  return apiFetch<TeamSession>('/teams/session', { token });
}

export async function patchRegistration(
  token: string,
  body: Partial<Pick<JoinBody, 'origin' | 'points_to_visit'>>,
) {
  return apiFetch<TeamPublic>('/teams/registration', {
    method: 'PATCH',
    token,
    body: JSON.stringify(body),
  });
}

export async function startGame(token: string) {
  return apiFetch<GamePackResponse>('/teams/start', { method: 'POST', token });
}

export async function fetchGamePack(token: string) {
  return apiFetch<GamePackResponse>('/teams/game', { token });
}