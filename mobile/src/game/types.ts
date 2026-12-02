import type { GamePackStep as ApiGamePackStep } from '../api/model';
import type { GamePack } from '../api/contracts';

export type { GamePack } from '../api/contracts';
export type GamePackStep = ApiGamePackStep;
export type GamePackTask = ApiGamePackStep['tasks'][number];

export function parseGamePack(raw: unknown): GamePack | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as GamePack;
  if (
    !candidate.data?.team?.id ||
    !candidate.data.scoring ||
    !Array.isArray(candidate.data.steps) ||
    !candidate.data.steps.every(
      (step) =>
        typeof step.checkpoint_id === 'string' && Array.isArray(step.tasks),
    )
  ) {
    return null;
  }
  return candidate;
}

export function findCurrentStep(
  pack: GamePack,
  localSteps: Record<string, StepLocalState>,
): GamePackStep | null {
  const ordered = [...pack.data.steps].sort((a, b) => a.position - b.position);
  for (const step of ordered) {
    const local = localSteps[step.checkpoint_id];
    if (!local?.storyRead) {
      return step;
    }
  }
  return null;
}

export type StepLocalState = {
  storyRead?: boolean;
  discoveryConfirmed: boolean;
  cluesUsed: number;
  storyUnlocked: boolean;
  tasksSkipped: boolean;
  completedTaskIds: string[];
  pendingPhotoTaskIds: string[];
  revealLetterMask?: string;
  revealPlaceName?: string;
  revealLat?: number;
  revealLng?: number;
  revealRadiusM?: number;
  revealExtraClue?: string;
};
