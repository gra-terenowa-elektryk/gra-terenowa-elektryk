import type { TeamSubmissionRow } from '../api/contracts';
import type { OutboxEntry } from '../outbox/types';
import type { GamePack, GamePackTask, StepLocalState } from './types';

const accepted = (status?: string) =>
  status === 'accepted' || status === 'auto_accepted';

function taskTypeById(
  tasks: GamePackTask[],
  taskId: string,
): string | undefined {
  return tasks.find((task) => task.id === taskId)?.task_type;
}

function countsAsDoneForProgress(
  taskType: string | undefined,
  verificationStatus: string | undefined,
): boolean {
  if (accepted(verificationStatus)) return true;
  return (
    verificationStatus === 'rejected' &&
    Boolean(taskType) &&
    taskType !== 'photo_upload'
  );
}

export function packHasRejectedPhotoTask(pack: GamePack): boolean {
  return pack.data.steps.some((step) =>
    (step.task_states ?? []).some((task) => {
      const taskType = taskTypeById(step.tasks, task.task_id);
      return (
        task.verification_status === 'rejected' && taskType === 'photo_upload'
      );
    }),
  );
}

/** Stan serwera + trwały dziennik działań; cache widoku nie zastępuje decyzji serwera. */
export function projectProgress(
  pack: GamePack,
  entries: OutboxEntry[],
  remembered: Record<string, StepLocalState>,
  submissions: TeamSubmissionRow[] = [],
) {
  const steps: Record<string, StepLocalState> = {};
  let score = pack.data.team.score;
  for (const base of pack.data.steps) {
    const stepEntries = entries.filter(
      (entry) =>
        entry.checkpointId === base.checkpoint_id &&
        entry.status !== 'rejected',
    );
    const state: StepLocalState = {
      discoveryConfirmed: base.discovery_confirmed,
      cluesUsed: base.clues_used,
      storyUnlocked: base.story_unlocked,
      tasksSkipped: base.tasks_skipped,
      completedTaskIds: [],
      pendingPhotoTaskIds: [],
      storyRead: remembered[base.checkpoint_id]?.storyRead ?? false,
    };
    const taskStates = base.task_states ?? [];
    for (const task of taskStates) {
      const taskType = taskTypeById(base.tasks, task.task_id);
      if (accepted(task.verification_status))
        state.completedTaskIds.push(task.task_id);
      else if (task.verification_status === 'pending')
        state.pendingPhotoTaskIds.push(task.task_id);
      else if (countsAsDoneForProgress(taskType, task.verification_status))
        state.completedTaskIds.push(task.task_id);
    }
    for (const row of submissions.filter(
      (row) => row.checkpoint_id === base.checkpoint_id && row.task_id,
    )) {
      if (taskStates.some((task) => task.task_id === row.task_id)) continue;
      const taskType = taskTypeById(base.tasks, row.task_id!);
      if (accepted(row.verification_status))
        state.completedTaskIds.push(row.task_id!);
      else if (row.verification_status === 'pending')
        state.pendingPhotoTaskIds.push(row.task_id!);
      else if (countsAsDoneForProgress(taskType, row.verification_status))
        state.completedTaskIds.push(row.task_id!);
    }
    for (const entry of stepEntries) {
      const row = submissions.find(
        (row) => row.client_submission_id === entry.clientSubmissionId,
      );
      const taskState = taskStates.find(
        (task) => task.task_id === entry.taskId,
      );
      const taskType = entry.taskId
        ? taskTypeById(base.tasks, entry.taskId)
        : undefined;
      const status =
        (entry.status === 'acked'
          ? taskState?.verification_status
          : undefined) ??
        row?.verification_status ??
        entry.verificationStatus;
      if (status === 'rejected') {
        if (entry.kind !== 'task' || !countsAsDoneForProgress(taskType, status))
          continue;
      }
      const queued =
        (entry.status === 'pending' || entry.status === 'uploading') && !row;
      switch (entry.kind) {
        case 'discovery':
          if (accepted(status) || queued) state.discoveryConfirmed = true;
          break;
        case 'clue':
          state.cluesUsed = Math.max(state.cluesUsed, entry.clueIndex ?? 0);
          if (queued && entry.clueIndex !== 3)
            score -= Number(
              pack.data.scoring[`clue_${entry.clueIndex}_cost`] ?? 0,
            );
          break;
        case 'skip':
          state.tasksSkipped = true;
          if (queued) score -= Number(pack.data.scoring.task_skip_cost ?? 0);
          break;
        case 'task':
          if (entry.taskId) {
            if (accepted(status)) {
              state.completedTaskIds.push(entry.taskId);
            } else if (
              (status === 'pending' || (!status && entry.photoUri)) &&
              entry.photoUri
            ) {
              state.pendingPhotoTaskIds.push(entry.taskId);
            } else if (
              countsAsDoneForProgress(taskType, status) ||
              (queued && !entry.photoUri)
            ) {
              state.completedTaskIds.push(entry.taskId);
            }
          }
          break;
        default: {
          const exhaustive: never = entry.kind;
          throw new Error(String(exhaustive));
        }
      }
    }
    state.completedTaskIds = [...new Set(state.completedTaskIds)];
    state.pendingPhotoTaskIds = [...new Set(state.pendingPhotoTaskIds)].filter(
      (id) => !state.completedTaskIds.includes(id),
    );
    const done = new Set([
      ...state.completedTaskIds,
      ...state.pendingPhotoTaskIds,
    ]);
    const allDone =
      state.tasksSkipped || base.tasks.every((task) => done.has(task.id));
    const rejectedPhoto =
      taskStates.some((task) => {
        const taskType = taskTypeById(base.tasks, task.task_id);
        return (
          task.verification_status === 'rejected' &&
          taskType === 'photo_upload' &&
          !done.has(task.task_id)
        );
      }) ||
      submissions.some(
        (row) =>
          row.checkpoint_id === base.checkpoint_id &&
          row.verification_status === 'rejected' &&
          row.task_id &&
          taskTypeById(base.tasks, row.task_id) === 'photo_upload' &&
          !done.has(row.task_id),
      );
    state.storyUnlocked =
      state.discoveryConfirmed &&
      (allDone || (base.story_unlocked && !rejectedPhoto));
    if (!state.storyUnlocked) state.storyRead = false;
    if (state.cluesUsed >= 1) state.revealLetterMask = base.letter_mask;
    if (state.cluesUsed >= 2) {
      if (base.reveal_as === 'route') {
        state.revealLat = base.lat;
        state.revealLng = base.lng;
        state.revealRadiusM = base.radius_m;
      } else state.revealPlaceName = base.place_name;
    }
    if (state.cluesUsed >= 3) state.revealExtraClue = base.extra_clue_text;
    steps[base.checkpoint_id] = state;
  }
  return { steps, score };
}