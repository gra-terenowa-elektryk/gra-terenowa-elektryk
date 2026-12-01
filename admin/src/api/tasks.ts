import { apiFetch } from './client';
import type { CheckpointTask } from './types';

export type TaskBody = {
  prompt: string;
  task_type: string;
  task_config: Record<string, unknown>;
};

export type TaskListResponse = {
  data: CheckpointTask[];
};

export async function listCheckpointTasks(
  checkpointId: string,
): Promise<CheckpointTask[]> {
  const res = await apiFetch<TaskListResponse>(
    `/checkpoints/${checkpointId}/tasks`,
  );
  return res.data;
}

export async function createCheckpointTask(
  checkpointId: string,
  body: TaskBody,
): Promise<CheckpointTask> {
  return apiFetch<CheckpointTask>(`/checkpoints/${checkpointId}/tasks`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateCheckpointTask(
  checkpointId: string,
  taskId: string,
  body: Partial<TaskBody>,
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
  const res = await apiFetch<TaskListResponse>(
    `/checkpoints/${checkpointId}/tasks/order`,
    {
      method: 'PUT',
      body: JSON.stringify({ task_ids: taskIds }),
    },
  );
  return res.data;
}