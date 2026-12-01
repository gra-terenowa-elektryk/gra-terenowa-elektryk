import { apiFetch } from './client';
import type { Checkpoint } from './types';

export type CheckpointBody = {
  place_name: string;
  clue_text: string;
  story_text?: string;
  extra_clue_text?: string;
  letter_mask?: string;
  confirm_by: 'gps' | 'name' | 'either';
  reveal_as: 'route' | 'name';
  lat: number;
  lng: number;
  radius_m: number;
};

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
  body: CheckpointBody,
): Promise<Checkpoint> {
  return apiFetch<Checkpoint>(`/games/${gameId}/checkpoints`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateCheckpoint(
  gameId: string,
  checkpointId: string,
  body: Partial<CheckpointBody>,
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