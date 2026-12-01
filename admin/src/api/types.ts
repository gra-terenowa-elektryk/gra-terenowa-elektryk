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

export type Game = GameListItem & {
  description: string;
  welcome_text: string;
  rules_text: string;
  scoring: Record<string, number>;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string; code: string }>;
  };
};