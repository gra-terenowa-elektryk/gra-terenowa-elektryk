import {
  createCheckpointApiV1GamesGameIdCheckpointsPost,
  deleteCheckpointApiV1GamesGameIdCheckpointsCheckpointIdDelete,
  getCheckpointApiV1GamesGameIdCheckpointsCheckpointIdGet,
  updateCheckpointApiV1GamesGameIdCheckpointsCheckpointIdPatch,
} from './generated/endpoints';
import type {
  CheckpointCreate,
  CheckpointSchema,
  CheckpointUpdate,
} from './model';
import { unwrapOrval } from './unwrapOrval';

export type Checkpoint = CheckpointSchema;
export type CheckpointBody = CheckpointCreate;
export type CheckpointPatch = CheckpointUpdate;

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
): Promise<Checkpoint> {
  return unwrapOrval<Checkpoint>(
    await createCheckpointApiV1GamesGameIdCheckpointsPost(gameId, body),
  );
}

export async function updateCheckpoint(
  gameId: string,
  checkpointId: string,
  body: CheckpointUpdate,
): Promise<Checkpoint> {
  return unwrapOrval<Checkpoint>(
    await updateCheckpointApiV1GamesGameIdCheckpointsCheckpointIdPatch(
      gameId,
      checkpointId,
      body,
    ),
  );
}

export async function deleteCheckpoint(
  gameId: string,
  checkpointId: string,
): Promise<void> {
  await deleteCheckpointApiV1GamesGameIdCheckpointsCheckpointIdDelete(
    gameId,
    checkpointId,
  );
}