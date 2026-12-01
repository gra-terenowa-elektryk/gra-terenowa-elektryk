import { apiFetch } from './client';
import type { GamePack } from '../game/types';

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
  return apiFetch<GamePack>('/teams/start', { method: 'POST', token });
}

export async function fetchGamePack(token: string) {
  return apiFetch<GamePack>('/teams/game', { token });
}

export type DiscoverBody = {
  client_submission_id: string;
  captured_at: string;
  client_lat: number;
  client_lng: number;
  place_name?: string | null;
};

export async function postDiscover(
  token: string,
  checkpointId: string,
  body: DiscoverBody,
) {
  return apiFetch<{ data: Record<string, unknown> }>(
    `/teams/checkpoints/${checkpointId}/discover`,
    {
      method: 'POST',
      token,
      body: JSON.stringify(body),
    },
  );
}

export type ClueBody = {
  client_submission_id: string;
  captured_at: string;
  clue_index: 1 | 2 | 3;
};

export async function postClue(
  token: string,
  checkpointId: string,
  body: ClueBody,
) {
  return apiFetch<{
    data: {
      clues_used: number;
      points_awarded: number;
      score: number;
      letter_mask?: string | null;
      lat?: number | null;
      lng?: number | null;
      radius_m?: number | null;
      place_name?: string | null;
      extra_clue_text?: string | null;
    };
  }>(`/teams/checkpoints/${checkpointId}/clues`, {
    method: 'POST',
    token,
    body: JSON.stringify(body),
  });
}

export type TaskBody = {
  client_submission_id: string;
  captured_at: string;
  client_lat: number;
  client_lng: number;
  answer_text: string | null;
  selected_option_ids: string[] | null;
  matches: Record<string, string>[] | null;
};

export async function postTaskSubmission(
  token: string,
  checkpointId: string,
  taskId: string,
  body: TaskBody,
) {
  return apiFetch<{ data: Record<string, unknown> }>(
    `/teams/checkpoints/${checkpointId}/tasks/${taskId}/submissions`,
    {
      method: 'POST',
      token,
      body: JSON.stringify(body),
    },
  );
}

export async function postSkipTasks(
  token: string,
  checkpointId: string,
  body: { client_submission_id: string; captured_at: string },
) {
  return apiFetch<{ data: Record<string, unknown> }>(
    `/teams/checkpoints/${checkpointId}/skip-tasks`,
    {
      method: 'POST',
      token,
      body: JSON.stringify(body),
    },
  );
}

export async function postFinish(token: string) {
  return apiFetch<{
    data: {
      play_status: 'finished';
      score: number;
      place: number;
      closed_steps: number;
    };
  }>('/teams/finish', { method: 'POST', token });
}