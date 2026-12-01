import {
  createTaskApiV1CheckpointsCheckpointIdTasksPost,
  deleteTaskApiV1CheckpointsCheckpointIdTasksTaskIdDelete,
  listTasksApiV1CheckpointsCheckpointIdTasksGet,
  reorderTasksApiV1CheckpointsCheckpointIdTasksOrderPut,
  updateTaskApiV1CheckpointsCheckpointIdTasksTaskIdPatch,
} from './generated/endpoints';
import type {
  CheckpointTaskCreate,
  CheckpointTaskListResponse,
  CheckpointTaskSchema,
  CheckpointTaskUpdate,
  TaskOrderUpdate,
} from './model';
import { unwrapOrval } from './unwrapOrval';

export type CheckpointTask = CheckpointTaskSchema;
export type TaskBody = CheckpointTaskCreate;
export type TaskPatch = CheckpointTaskUpdate;

export async function listCheckpointTasks(
  checkpointId: string,
): Promise<CheckpointTask[]> {
  const res = unwrapOrval<CheckpointTaskListResponse>(
    await listTasksApiV1CheckpointsCheckpointIdTasksGet(checkpointId),
  );
  return res.data;
}

export async function createCheckpointTask(
  checkpointId: string,
  body: CheckpointTaskCreate,
): Promise<CheckpointTask> {
  return unwrapOrval<CheckpointTask>(
    await createTaskApiV1CheckpointsCheckpointIdTasksPost(checkpointId, body),
  );
}

export async function updateCheckpointTask(
  checkpointId: string,
  taskId: string,
  body: CheckpointTaskUpdate,
): Promise<CheckpointTask> {
  return unwrapOrval<CheckpointTask>(
    await updateTaskApiV1CheckpointsCheckpointIdTasksTaskIdPatch(
      checkpointId,
      taskId,
      body,
    ),
  );
}

export async function deleteCheckpointTask(
  checkpointId: string,
  taskId: string,
): Promise<void> {
  await deleteTaskApiV1CheckpointsCheckpointIdTasksTaskIdDelete(
    checkpointId,
    taskId,
  );
}

export async function reorderCheckpointTasks(
  checkpointId: string,
  taskIds: string[],
): Promise<CheckpointTask[]> {
  const body: TaskOrderUpdate = { task_ids: taskIds };
  const res = unwrapOrval<CheckpointTaskListResponse>(
    await reorderTasksApiV1CheckpointsCheckpointIdTasksOrderPut(
      checkpointId,
      body,
    ),
  );
  return res.data;
}