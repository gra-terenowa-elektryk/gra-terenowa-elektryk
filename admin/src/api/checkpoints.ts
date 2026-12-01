import { apiFetch } from './client';
import type {
  CheckpointCreate,
  CheckpointSchema,
  CheckpointUpdate,
} from './model';

export type Checkpoint = CheckpointSchema;
export type CheckpointBody = CheckpointCreate;
export type CheckpointPatch = CheckpointUpdate;

export async function getCheckpoint(
  gameId: string,
  checkpointId: string,
): Promise<Checkpoint> {
  return apiFetch<Checkpoint>(
    `/games/${gameId}/checkpoints/${checkpointId}`,
  );
}

export async function createCheckpoint(
  gameId: string,
  body: CheckpointCreate,
): Promise<Checkpoint> {
  return apiFetch<Checkpoint>(`/games/${gameId}/checkpoints`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateCheckpoint(
  gameId: string,
  checkpointId: string,
  body: CheckpointUpdate,
): Promise<Checkpoint> {
  return apiFetch<Checkpoint>(
    `/games/${gameId}/checkpoints/${checkpointId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    },
  );
}

export async function deleteCheckpoint(
  gameId: string,
  checkpointId: string,
): Promise<void> {
  await apiFetch<void>(
    `/games/${gameId}/checkpoints/${checkpointId}`,
    { method: 'DELETE' },
  );
}