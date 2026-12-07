import {
  createGameApiV1GamesPost,
  deleteGameApiV1GamesGameIdDelete,
  getGameApiV1GamesGameIdGet,
  listGamesApiV1GamesGet,
  publishGameApiV1GamesGameIdPublishPost,
  revertGameToDraftApiV1GamesGameIdRevertToDraftPost,
  updateGameApiV1GamesGameIdPatch,
} from './generated/endpoints';
import type { ListGamesApiV1GamesGetParams } from './model';
import type { GameMutationResponse } from './model';
import type {
  Game,
  GameCreateBody,
  GameDetail,
  GameListResponse,
  GameMetadataUpdate,
  GameMutationResult,
  GameScoringUpdate,
} from './types';
import { unwrapOrval } from './unwrapOrval';

export type ListGamesParams = ListGamesApiV1GamesGetParams;

export async function listGames(
  params: ListGamesParams = {},
): Promise<GameListResponse> {
  return unwrapOrval<GameListResponse>(
    await listGamesApiV1GamesGet(params),
  );
}

export async function createGame(body: GameCreateBody): Promise<Game> {
  return unwrapOrval<Game>(await createGameApiV1GamesPost(body));
}

export async function getGame(gameId: string): Promise<GameDetail> {
  return unwrapOrval<GameDetail>(await getGameApiV1GamesGameIdGet(gameId));
}

function toGameMutation(body: GameMutationResponse): GameMutationResult {
  return {
    gameId: body.game_id,
    forked: body.forked,
    game: body.game,
  };
}

export async function updateGameMetadata(
  gameId: string,
  body: GameMetadataUpdate & { fork_if_played?: boolean },
): Promise<GameMutationResult> {
  return toGameMutation(
    unwrapOrval<GameMutationResponse>(
      await updateGameApiV1GamesGameIdPatch(gameId, body),
    ),
  );
}

export async function updateGameScoring(
  gameId: string,
  body: GameScoringUpdate & { fork_if_played?: boolean },
): Promise<GameMutationResult> {
  return toGameMutation(
    unwrapOrval<GameMutationResponse>(
      await updateGameApiV1GamesGameIdPatch(gameId, body),
    ),
  );
}

export async function publishGame(gameId: string): Promise<Game> {
  return unwrapOrval<Game>(
    await publishGameApiV1GamesGameIdPublishPost(gameId),
  );
}

export async function revertGameToDraft(gameId: string): Promise<Game> {
  return unwrapOrval<Game>(
    await revertGameToDraftApiV1GamesGameIdRevertToDraftPost(gameId),
  );
}

export async function deleteGame(gameId: string): Promise<void> {
  unwrapOrval(await deleteGameApiV1GamesGameIdDelete(gameId));
}