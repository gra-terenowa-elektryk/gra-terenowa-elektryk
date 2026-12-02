import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLogger } from '../logging/logger';
import type { GamePack, StepLocalState } from './types';

const log = createLogger('game');

const LOCAL_SCORE_KEY = 'local_score';
const STEP_STATE_KEY = 'step_local_state';

export async function loadLocalScore(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(LOCAL_SCORE_KEY);
  if (raw === null) {
    return null;
  }
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

export async function saveLocalScore(score: number): Promise<void> {
  await AsyncStorage.setItem(LOCAL_SCORE_KEY, String(score));
  log.debug('local_score_saved', { score });
}

export async function initLocalScoreFromPack(pack: GamePack): Promise<number> {
  const existing = await loadLocalScore();
  if (existing !== null) {
    return existing;
  }
  const score = pack.data.team.score;
  await saveLocalScore(score);
  return score;
}

export async function loadStepLocalState(): Promise<
  Record<string, StepLocalState>
> {
  const raw = await AsyncStorage.getItem(STEP_STATE_KEY);
  if (!raw) {
    return {};
  }
  return JSON.parse(raw) as Record<string, StepLocalState>;
}

export async function saveStepLocalState(
  state: Record<string, StepLocalState>,
): Promise<void> {
  await AsyncStorage.setItem(STEP_STATE_KEY, JSON.stringify(state));
  log.debug('step_local_state_saved', { checkpointCount: Object.keys(state).length });
}

export function mergeStepLocal(
  serverStep: GamePack['data']['steps'][number],
  local: StepLocalState | undefined,
): StepLocalState {
  return {
    discoveryConfirmed:
      local?.discoveryConfirmed ?? serverStep.discovery_confirmed,
    cluesUsed: Math.max(local?.cluesUsed ?? 0, serverStep.clues_used),
    storyUnlocked: local?.storyUnlocked ?? serverStep.story_unlocked,
    tasksSkipped: local?.tasksSkipped ?? serverStep.tasks_skipped,
    completedTaskIds: local?.completedTaskIds ?? [],
    pendingPhotoTaskIds: local?.pendingPhotoTaskIds ?? [],
  };
}

export function allTasksDone(
  step: GamePack['data']['steps'][number],
  local: StepLocalState,
): boolean {
  if (local.tasksSkipped) {
    return true;
  }
  const done = new Set([
    ...local.completedTaskIds,
    ...local.pendingPhotoTaskIds,
  ]);
  if (step.tasks.length === 0) {
    return true;
  }
  return step.tasks.every((t) => done.has(t.id));
}