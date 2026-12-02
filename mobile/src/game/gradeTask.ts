import { distanceM } from './geo';
import type { GamePackTask } from './types';

export function gradeTaskLocal(
  task: GamePackTask,
  answerText: string | undefined,
  selectedOptionIds: string[] | undefined,
  matches: { id: string; right: string }[] | undefined,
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
      return (
        selectedOptionIds?.length === 1 &&
        Boolean(chosen && String(chosen).trim() === correct)
      );
    }
    case 'multi_choice': {
      const correct = new Set(
        ((config.correct_option_ids as string[]) ?? []).map((id) =>
          String(id).trim(),
        ),
      );
      const chosen = new Set(
        (selectedOptionIds ?? []).map((id) => String(id).trim()),
      );
      return (
        correct.size > 0 &&
        chosen.size === (selectedOptionIds?.length ?? 0) &&
        chosen.size === correct.size &&
        [...correct].every((id) => chosen.has(id))
      );
    }
    case 'matching': {
      const pairs = (config.pairs as { id: string; right: string }[]) ?? [];
      const expected = Object.fromEntries(
        pairs.map((p) => [String(p.id), String(p.right)]),
      );
      const provided = Object.fromEntries(
        (matches ?? []).map((m) => [String(m.id), String(m.right)]),
      );
      return (
        pairs.length > 0 &&
        matches?.length === pairs.length &&
        Object.keys(provided).length === pairs.length &&
        Object.keys(expected).every((id) => provided[id] === expected[id])
      );
    }
    case 'gps_only':
      return distanceM(clientLat, clientLng, cpLat, cpLng) <= cpRadiusM;
    default:
      return false;
  }
}
