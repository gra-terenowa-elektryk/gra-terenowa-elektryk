import type { GamePackStep, GamePackTask } from './types';

export function validateTaskInput(
  task: GamePackTask,
  answerText: string,
  selectedOptionIds: string[],
  matches: { id: string; right: string }[],
): string | null {
  switch (task.task_type) {
    case 'text_input':
      return answerText.trim() ? null : 'Wpisz odpowiedź.';
    case 'single_choice':
      return selectedOptionIds.length === 1 ? null : 'Wybierz jedną opcję.';
    case 'multi_choice':
      return selectedOptionIds.length > 0 ? null : 'Wybierz co najmniej jedną opcję.';
    case 'matching': {
      const pairs = (task.task_config.pairs as { id: string }[]) ?? [];
      if (matches.length !== pairs.length) return 'Połącz wszystkie pary.';
      for (const pair of pairs) {
        if (!matches.some((m) => m.id === pair.id && m.right.trim())) {
          return 'Połącz wszystkie pary.';
        }
      }
      return null;
    }
    case 'gps_only':
    case 'photo_upload':
      return null;
    default:
      return null;
  }
}

export function validateDiscoveryInput(
  step: GamePackStep,
  placeName: string,
  needsGps: boolean,
  hasCoords: boolean,
): string | null {
  if (needsGps && !hasCoords) {
    return 'Brak lokalizacji. Włącz GPS lub wpisz nazwę, jeśli dopuszcza ją ten punkt.';
  }
  if (step.confirm_by === 'name' && !placeName.trim()) {
    return 'Wpisz nazwę miejsca.';
  }
  if (step.confirm_by === 'either' && !placeName.trim() && !hasCoords) {
    return 'Wpisz nazwę miejsca albo potwierdź lokalizacją.';
  }
  return null;
}