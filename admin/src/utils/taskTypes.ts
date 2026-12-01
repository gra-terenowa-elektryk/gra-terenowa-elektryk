export type TaskType =
  | 'text_input'
  | 'single_choice'
  | 'multi_choice'
  | 'matching'
  | 'photo_upload'
  | 'gps_only';

export const TASK_TYPE_OPTIONS: Array<{ value: TaskType; label: string }> = [
  { value: 'text_input', label: 'Odpowiedź tekstowa' },
  { value: 'single_choice', label: 'Jeden wybór' },
  { value: 'multi_choice', label: 'Wiele odpowiedzi' },
  { value: 'matching', label: 'Łączenie par' },
  { value: 'photo_upload', label: 'Zdjęcie' },
  { value: 'gps_only', label: 'Tylko GPS' },
];

export function defaultTaskConfig(type: TaskType): Record<string, unknown> {
  switch (type) {
    case 'text_input':
      return {
        accepted_answers: [''],
        case_sensitive: false,
        trim: true,
      };
    case 'single_choice':
      return {
        options: [
          { id: 'a', label: 'Opcja A' },
          { id: 'b', label: 'Opcja B' },
        ],
        correct_option_id: 'a',
      };
    case 'multi_choice':
      return {
        options: [
          { id: 'a', label: 'Opcja A' },
          { id: 'b', label: 'Opcja B' },
        ],
        correct_option_ids: ['a'],
        scoring: 'all_or_nothing',
      };
    case 'matching':
      return {
        pairs: [
          { id: 'p1', left: 'Lewo 1', right: 'Prawo 1' },
          { id: 'p2', left: 'Lewo 2', right: 'Prawo 2' },
        ],
      };
    case 'photo_upload':
      return {
        requires_admin_approval: true,
        allow_gallery: true,
        hint: '',
      };
    case 'gps_only':
      return {
        auto_complete_on_enter: true,
      };
    default: {
      const _exhaustive: never = type;
      return _exhaustive;
    }
  }
}

export function taskTypeLabel(type: string): string {
  return TASK_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;
}