import { API_PREFIX, ApiError, type ApiErrorBody, apiFetch } from './client';
import type {
  ClueRequest,
  DiscoverRequest,
  FinishResultResponse,
  JoinBody,
  LeaderboardEntry,
  LeaderboardResponse,
  SkipTasksRequest,
  TaskResultResponse,
  TeamPublic,
  TeamRegistrationPatch,
  TeamSession,
  TeamSessionCreatedResponse,
  TeamSubmissionListResponse,
  TeamSubmissionRow,
} from './contracts';
import type { GamePack } from '../game/types';

export type {
  JoinBody,
  LeaderboardEntry,
  LobbyTeamView,
  TeamPublic,
  TeamSession,
  TeamSubmissionRow,
} from './contracts';

export type DiscoverBody = DiscoverRequest;
export type ClueBody = ClueRequest;
export type TaskResult = TaskResultResponse;
export type TaskBody = {
  client_submission_id: string;
  captured_at: string;
  client_lat: number;
  client_lng: number;
  answer_text: string | null;
  selected_option_ids: string[] | null;
  matches: { id: string; right: string }[] | null;
};

export async function joinTeam(body: JoinBody) {
  return apiFetch<TeamSessionCreatedResponse>('/teams/join', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getSession(token: string) {
  return apiFetch<TeamSession>('/teams/session', { token });
}

export async function patchRegistration(
  token: string,
  body: TeamRegistrationPatch,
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

export async function postTaskSubmission(
  token: string,
  checkpointId: string,
  taskId: string,
  body: TaskBody,
) {
  return apiFetch<TaskResult>(
    `/teams/checkpoints/${checkpointId}/tasks/${taskId}/submissions`,
    {
      method: 'POST',
      token,
      body: JSON.stringify(body),
    },
  );
}

export async function postTaskPhotoSubmission(
  token: string,
  checkpointId: string,
  taskId: string,
  body: Omit<TaskBody, 'answer_text' | 'selected_option_ids' | 'matches'>,
  photoUri: string,
  mimeType: string,
): Promise<TaskResult> {
  const form = new FormData();
  form.append('client_submission_id', body.client_submission_id);
  form.append('captured_at', body.captured_at);
  form.append('client_lat', String(body.client_lat));
  form.append('client_lng', String(body.client_lng));
  form.append('photo', {
    uri: photoUri,
    name: 'photo.jpg',
    type: mimeType || 'image/jpeg',
  } as unknown as Blob);

  const response = await fetch(
    `${API_PREFIX}/teams/checkpoints/${checkpointId}/tasks/${taskId}/submissions`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    },
  );

  if (!response.ok) {
    let errBody: ApiErrorBody;
    try {
      errBody = (await response.json()) as ApiErrorBody;
    } catch {
      errBody = {
        error: {
          code: 'unknown',
          message: response.statusText || 'Upload nie powiódł się',
        },
      };
    }
    throw new ApiError(response.status, errBody);
  }

  return response.json() as Promise<TaskResult>;
}

export async function postSkipTasks(
  token: string,
  checkpointId: string,
  body: SkipTasksRequest,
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

export async function fetchLeaderboard(token: string) {
  return apiFetch<LeaderboardResponse>('/teams/leaderboard', { token });
}

export async function listTeamSubmissions(token: string) {
  return apiFetch<TeamSubmissionListResponse>('/teams/submissions', {
    token,
  });
}

export async function postFinish(token: string) {
  return apiFetch<FinishResultResponse>('/teams/finish', {
    method: 'POST',
    token,
  });
}