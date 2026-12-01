import { distanceM } from './geo';
import type { GamePackTask } from './types';

export function gradeTaskLocal(
  task: GamePackTask,
  answerText: string | undefined,
  selectedOptionIds: string[] | undefined,
  clientLat: number,
  clientLng: number,
  cpLat: number,
  cpLng: number,
  cpRadiusM: number,
): boolean {
  const config = task.task_config;
  switch (task.task_type) {
    case 'text_input': {
      const answers = (config.accepted_answers as string[]) ?? [];
      const caseSensitive = Boolean(config.case_sensitive);
      const trim = config.trim !== false;
      const raw = answerText ?? '';
      const candidate = trim ? raw.trim() : raw;
      return answers.some((ans) => {
        const expected = trim ? String(ans).trim() : String(ans);
        return caseSensitive
          ? candidate === expected
          : candidate.toLowerCase() === expected.toLowerCase();
      });
    }
    case 'single_choice': {
      const correct = String(config.correct_option_id ?? '').trim();
      const chosen = selectedOptionIds?.[0];
      return Boolean(chosen && String(chosen).trim() === correct);
    }
    case 'gps_only':
      return distanceM(clientLat, clientLng, cpLat, cpLng) <= cpRadiusM;
    default:
      return false;
  }
}