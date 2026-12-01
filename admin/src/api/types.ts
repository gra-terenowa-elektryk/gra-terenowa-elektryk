/** Tymczasowe typy zgodne ze spec — po uruchomieniu Orval zastąpi je generator. */

export type GameStatus = 'draft' | 'published';

export type GameListItem = {
  id: string;
  title: string;
  status: GameStatus;
  checkpoint_count: number;
  created_at: string;
  updated_at: string;
};

export type PaginationMeta = {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
};

export type GameListResponse = {
  data: GameListItem[];
  meta: PaginationMeta;
};

export type GameCreateBody = {
  title: string;
  description: string;
  welcome_text?: string;
  rules_text?: string;
};

export type GameScoring = {
  discovery_base: number;
  task_base: number;
  clue_1_cost: number;
  clue_2_cost: number;
  task_skip_cost: number;
};

export type Game = GameListItem & {
  description: string;
  welcome_text: string;
  rules_text: string;
  scoring: GameScoring;
};

export type CheckpointTask = {
  id: string;
  order: number;
  prompt: string;
  task_type: string;
  task_config: Record<string, unknown>;
};

export type Checkpoint = {
  id: string;
  sort_order: number;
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
  tasks: CheckpointTask[];
};

export type GameDetail = Game & {
  checkpoints: Checkpoint[];
};

export type GameMetadataUpdate = {
  title: string;
  description: string;
  welcome_text: string;
  rules_text: string;
};

export type GameScoringUpdate = {
  scoring: GameScoring;
};

export type ApiErrorDetail = {
  field: string;
  message: string;
  code: string;
  checkpoint_id?: string;
  task_id?: string;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
};