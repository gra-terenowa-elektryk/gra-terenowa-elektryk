import { apiRequest, HttpError } from './client';
import {
  createCheckpointApiV1GamesGameIdCheckpointsPost,
  getCheckpointApiV1GamesGameIdCheckpointsCheckpointIdGet,
  updateCheckpointApiV1GamesGameIdCheckpointsCheckpointIdPatch,
} from './generated/endpoints';
import type {
  CheckpointCreate,
  CheckpointDeleteResponse,
  CheckpointMutationResponse,
  CheckpointSchema,
  CheckpointUpdate,
} from './model';
import { unwrapOrval } from './unwrapOrval';

export type Checkpoint = CheckpointSchema;
export type CheckpointBody = CheckpointCreate;
export type CheckpointPatch = CheckpointUpdate;

export type CheckpointMutationResult = {
  gameId: string;
  forked: boolean;
  checkpoint: Checkpoint;
};

function toCheckpointMutation(
  body: CheckpointMutationResponse,
): CheckpointMutationResult {
  return {
    gameId: body.game_id,
    forked: body.forked,
    checkpoint: body.checkpoint,
  };
}

export async function getCheckpoint(
  gameId: string,
  checkpointId: string,
): Promise<Checkpoint> {
  return unwrapOrval<Checkpoint>(
    await getCheckpointApiV1GamesGameIdCheckpointsCheckpointIdGet(
      gameId,
      checkpointId,
    ),
  );
}

export async function createCheckpoint(
  gameId: string,
  body: CheckpointCreate,
): Promise<CheckpointMutationResult> {
  return toCheckpointMutation(
    unwrapOrval<CheckpointMutationResponse>(
      await createCheckpointApiV1GamesGameIdCheckpointsPost(gameId, body),
    ),
  );
}

export async function updateCheckpoint(
  gameId: string,
  checkpointId: string,
  body: CheckpointUpdate,
): Promise<CheckpointMutationResult> {
  return toCheckpointMutation(
    unwrapOrval<CheckpointMutationResponse>(
      await updateCheckpointApiV1GamesGameIdCheckpointsCheckpointIdPatch(
        gameId,
        checkpointId,
        body,
      ),
    ),
  );
}

export type CheckpointDeleteResult = {
  forked: boolean;
  gameId?: string;
};

export async function deleteCheckpoint(
  gameId: string,
  checkpointId: string,
  forkIfPlayed = false,
): Promise<CheckpointDeleteResult> {
  const query = forkIfPlayed ? '?fork_if_played=true' : '';
  const response = await apiRequest(
    `/games/${gameId}/checkpoints/${checkpointId}${query}`,
    { method: 'DELETE' },
  );
  if (response.status === 204) {
    return { forked: false };
  }
  if (!response.ok) {
    throw new HttpError(response.status, (await response.json()) as never);
  }
  const body = (await response.json()) as CheckpointDeleteResponse;
  return { forked: body.forked, gameId: body.game_id };
}