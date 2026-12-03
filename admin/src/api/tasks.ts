import { apiRequest, HttpError } from './client';
import {
  createTaskApiV1CheckpointsCheckpointIdTasksPost,
  listTasksApiV1CheckpointsCheckpointIdTasksGet,
  reorderTasksApiV1CheckpointsCheckpointIdTasksOrderPut,
  updateTaskApiV1CheckpointsCheckpointIdTasksTaskIdPatch,
} from './generated/endpoints';
import type {
  CheckpointTaskCreate,
  CheckpointTaskDeleteResponse,
  CheckpointTaskListMutationResponse,
  CheckpointTaskListResponse,
  CheckpointTaskMutationResponse,
  CheckpointTaskSchema,
  CheckpointTaskUpdate,
  TaskOrderUpdate,
} from './model';
import { unwrapOrval } from './unwrapOrval';

export type CheckpointTask = CheckpointTaskSchema;
export type TaskBody = CheckpointTaskCreate;
export type TaskPatch = CheckpointTaskUpdate;

export type TaskMutationResult = {
  gameId: string;
  forked: boolean;
  checkpointId: string;
  task: CheckpointTask;
};

export type TaskListMutationResult = {
  gameId: string;
  forked: boolean;
  checkpointId: string;
  tasks: CheckpointTask[];
};

export async function listCheckpointTasks(
  checkpointId: string,
): Promise<CheckpointTask[]> {
  const res = unwrapOrval<CheckpointTaskListResponse>(
    await listTasksApiV1CheckpointsCheckpointIdTasksGet(checkpointId),
  );
  return res.data;
}

function toTaskMutation(body: CheckpointTaskMutationResponse): TaskMutationResult {
  return {
    gameId: body.game_id,
    forked: body.forked,
    checkpointId: body.checkpoint_id,
    task: body.task,
  };
}

export async function createCheckpointTask(
  checkpointId: string,
  body: CheckpointTaskCreate,
): Promise<TaskMutationResult> {
  return toTaskMutation(
    unwrapOrval<CheckpointTaskMutationResponse>(
      await createTaskApiV1CheckpointsCheckpointIdTasksPost(checkpointId, body),
    ),
  );
}

export async function updateCheckpointTask(
  checkpointId: string,
  taskId: string,
  body: CheckpointTaskUpdate,
): Promise<TaskMutationResult> {
  return toTaskMutation(
    unwrapOrval<CheckpointTaskMutationResponse>(
      await updateTaskApiV1CheckpointsCheckpointIdTasksTaskIdPatch(
        checkpointId,
        taskId,
        body,
      ),
    ),
  );
}

export async function deleteCheckpointTask(
  checkpointId: string,
  taskId: string,
  forkIfPlayed = false,
): Promise<TaskListMutationResult | { forked: false }> {
  const query = forkIfPlayed ? '?fork_if_played=true' : '';
  const response = await apiRequest(
    `/checkpoints/${checkpointId}/tasks/${taskId}${query}`,
    { method: 'DELETE' },
  );
  if (response.status === 204) {
    return { forked: false };
  }
  if (!response.ok) {
    throw new HttpError(response.status, (await response.json()) as never);
  }
  const body = (await response.json()) as CheckpointTaskDeleteResponse;
  return {
    gameId: body.game_id,
    forked: body.forked,
    checkpointId: body.checkpoint_id,
    tasks: [],
  };
}

export async function reorderCheckpointTasks(
  checkpointId: string,
  taskIds: string[],
  forkIfPlayed = false,
): Promise<TaskListMutationResult> {
  const body: TaskOrderUpdate = { task_ids: taskIds, fork_if_played: forkIfPlayed };
  const res = unwrapOrval<CheckpointTaskListMutationResponse>(
    await reorderTasksApiV1CheckpointsCheckpointIdTasksOrderPut(
      checkpointId,
      body,
    ),
  );
  return {
    gameId: res.game_id,
    forked: res.forked,
    checkpointId: res.checkpoint_id,
    tasks: res.data,
  };
}