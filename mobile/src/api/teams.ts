import { API_PREFIX, ApiError, type ApiErrorBody } from './client';
import type {
  ClueRequest,
  ClueResultResponse,
  DiscoverRequest,
  DiscoverResultResponse,
  FinishResultResponse,
  JoinBody,
  LeaderboardEntry,
  LeaderboardResponse,
  SkipTasksRequest,
  SkipTasksResultResponse,
  TaskResultResponse,
  TeamPublic,
  TeamRegistrationPatch,
  TeamSession,
  TeamSessionCreatedResponse,
  TeamSubmissionListResponse,
  TeamSubmissionRow,
} from './contracts';
import {
  discoverCheckpointApiV1TeamsCheckpointsCheckpointIdDiscoverPost,
  finishTeamApiV1TeamsFinishPost,
  getGamePackApiV1TeamsGameGet,
  getSessionApiV1TeamsSessionGet,
  joinTeamApiV1TeamsJoinPost,
  leaderboardApiV1TeamsLeaderboardGet,
  listTeamSubmissionsApiV1TeamsSubmissionsGet,
  patchRegistrationApiV1TeamsRegistrationPatch,
  requestClueApiV1TeamsCheckpointsCheckpointIdCluesPost,
  skipCheckpointTasksApiV1TeamsCheckpointsCheckpointIdSkipTasksPost,
  startRouteApiV1TeamsStartPost,
  submitTaskApiV1TeamsCheckpointsCheckpointIdTasksTaskIdSubmissionsPost,
} from './generated/teams';
import type { SubmitTaskApiV1TeamsCheckpointsCheckpointIdTasksTaskIdSubmissionsPostBodyOne } from './model';
import type { GamePack } from '../game/types';
import { teamFetch } from './teamFetch';
import { unwrapOrval } from './unwrapOrval';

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
  return unwrapOrval<TeamSessionCreatedResponse>(
    await joinTeamApiV1TeamsJoinPost(body),
  );
}

export async function getSession(token: string) {
  return unwrapOrval<TeamSession>(
    await getSessionApiV1TeamsSessionGet(teamFetch(token)),
  );
}

export async function patchRegistration(
  token: string,
  body: TeamRegistrationPatch,
) {
  return unwrapOrval<TeamPublic>(
    await patchRegistrationApiV1TeamsRegistrationPatch(body, teamFetch(token)),
  );
}

export async function startGame(token: string) {
  return unwrapOrval<GamePack>(
    await startRouteApiV1TeamsStartPost(teamFetch(token)),
  );
}

export async function fetchGamePack(token: string) {
  return unwrapOrval<GamePack>(
    await getGamePackApiV1TeamsGameGet(teamFetch(token)),
  );
}

export async function postDiscover(
  token: string,
  checkpointId: string,
  body: DiscoverBody,
) {
  return unwrapOrval<DiscoverResultResponse>(
    await discoverCheckpointApiV1TeamsCheckpointsCheckpointIdDiscoverPost(
      checkpointId,
      body,
      teamFetch(token),
    ),
  );
}

export async function postClue(
  token: string,
  checkpointId: string,
  body: ClueBody,
) {
  return unwrapOrval<ClueResultResponse>(
    await requestClueApiV1TeamsCheckpointsCheckpointIdCluesPost(
      checkpointId,
      body,
      teamFetch(token),
    ),
  );
}

export async function postTaskSubmission(
  token: string,
  checkpointId: string,
  taskId: string,
  body: TaskBody,
) {
  const payload =
    body as SubmitTaskApiV1TeamsCheckpointsCheckpointIdTasksTaskIdSubmissionsPostBodyOne;
  return unwrapOrval<TaskResult>(
    await submitTaskApiV1TeamsCheckpointsCheckpointIdTasksTaskIdSubmissionsPost(
      checkpointId,
      taskId,
      payload,
      teamFetch(token),
    ),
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
  return unwrapOrval<SkipTasksResultResponse>(
    await skipCheckpointTasksApiV1TeamsCheckpointsCheckpointIdSkipTasksPost(
      checkpointId,
      body,
      teamFetch(token),
    ),
  );
}

export async function fetchLeaderboard(token: string) {
  return unwrapOrval<LeaderboardResponse>(
    await leaderboardApiV1TeamsLeaderboardGet(teamFetch(token)),
  );
}

export async function listTeamSubmissions(token: string) {
  return unwrapOrval<TeamSubmissionListResponse>(
    await listTeamSubmissionsApiV1TeamsSubmissionsGet(teamFetch(token)),
  );
}

export async function postFinish(token: string) {
  return unwrapOrval<FinishResultResponse>(
    await finishTeamApiV1TeamsFinishPost(teamFetch(token)),
  );
}