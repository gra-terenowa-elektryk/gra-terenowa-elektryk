export type GamePackTask = {
  id: string;
  order: number;
  prompt: string;
  task_type: string;
  task_config: Record<string, unknown>;
};

export type GamePackStep = {
  position: number;
  checkpoint_id: string;
  place_name: string;
  clue_text: string;
  story_text: string;
  extra_clue_text: string;
  letter_mask: string;
  confirm_by: 'gps' | 'name' | 'either';
  reveal_as: 'route' | 'name';
  lat: number;
  lng: number;
  radius_m: number;
  clues_used: number;
  discovery_confirmed: boolean;
  discovery_points: number;
  tasks_skipped: boolean;
  story_unlocked: boolean;
  tasks: GamePackTask[];
};

export type GamePack = {
  data: {
    team: {
      id: string;
      team_name: string;
      origin: 'resident' | 'visitor';
      points_to_visit: number;
      status: string;
      play_status: string;
      score: number;
      current_index: number;
    };
    scoring: Record<string, number>;
    steps: GamePackStep[];
  };
};

export function parseGamePack(raw: unknown): GamePack | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as GamePack;
  if (!candidate.data?.steps || !Array.isArray(candidate.data.steps)) {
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
    const storyUnlocked =
      local?.storyUnlocked ??
      (step.story_unlocked ||
        (local?.tasksSkipped ?? step.tasks_skipped));
    if (!storyUnlocked) {
      return step;
    }
  }
  return null;
}

export type StepLocalState = {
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