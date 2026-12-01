import { apiFetch } from './client';
import type {
  CheckpointTaskCreate,
  CheckpointTaskListResponse,
  CheckpointTaskSchema,
  CheckpointTaskUpdate,
  TaskOrderUpdate,
} from './model';

export type CheckpointTask = CheckpointTaskSchema;
export type TaskBody = CheckpointTaskCreate;
export type TaskPatch = CheckpointTaskUpdate;

export async function listCheckpointTasks(
  checkpointId: string,
): Promise<CheckpointTask[]> {
  const res = await apiFetch<CheckpointTaskListResponse>(
    `/checkpoints/${checkpointId}/tasks`,
  );
  return res.data;
}

export async function createCheckpointTask(
  checkpointId: string,
  body: CheckpointTaskCreate,
): Promise<CheckpointTask> {
  return apiFetch<CheckpointTask>(`/checkpoints/${checkpointId}/tasks`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateCheckpointTask(
  checkpointId: string,
  taskId: string,
  body: CheckpointTaskUpdate,
): Promise<CheckpointTask> {
  return apiFetch<CheckpointTask>(
    `/checkpoints/${checkpointId}/tasks/${taskId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    },
  );
}

export async function deleteCheckpointTask(
  checkpointId: string,
  taskId: string,
): Promise<void> {
  await apiFetch<void>(`/checkpoints/${checkpointId}/tasks/${taskId}`, {
    method: 'DELETE',
  });
}

export async function reorderCheckpointTasks(
  checkpointId: string,
  taskIds: string[],
): Promise<CheckpointTask[]> {
  const body: TaskOrderUpdate = { task_ids: taskIds };
  const res = await apiFetch<CheckpointTaskListResponse>(
    `/checkpoints/${checkpointId}/tasks/order`,
    {
      method: 'PUT',
      body: JSON.stringify(body),
    },
  );
  return res.data;
}