/**
 * Cienka warstwa kompatybilności nad Orval (`admin/src/api/model`).
 * Błąd API nie jest w OpenAPI — zostaje ręcznie.
 */

import type {
  CheckpointSchema,
  CheckpointTaskSchema,
  GameCreate,
  GameDetailSchema,
  GameSchema,
  GameSchemaStatus,
  GameUpdate,
  ScoringSchema,
} from './model';

export type { GameListItem, GameListResponse, PaginationMeta } from './model';

export type GameStatus = GameSchemaStatus;

export type Game = GameSchema;
export type GameDetail = GameDetailSchema;
export type GameCreateBody = GameCreate;
export type GameMetadataUpdate = Required<
  Pick<GameUpdate, 'title' | 'description' | 'welcome_text' | 'rules_text'>
>;
export type GameScoring = ScoringSchema;
export type GameScoringUpdate = Pick<GameUpdate, 'scoring'>;
export type GameMutationResult = {
  gameId: string;
  forked: boolean;
  game: Game;
};
export type Checkpoint = CheckpointSchema;
export type CheckpointTask = CheckpointTaskSchema;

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