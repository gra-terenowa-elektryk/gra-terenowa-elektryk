import {
  blockTeamApiV1LobbiesLobbyIdTeamsTeamIdBlockPost,
  createLobbyApiV1GamesGameIdLobbiesPost,
  finishLobbyApiV1LobbiesLobbyIdFinishPost,
  getLobbyApiV1LobbiesLobbyIdGet,
  kickTeamApiV1LobbiesLobbyIdTeamsTeamIdKickPost,
  listGameLobbiesApiV1GamesGameIdLobbiesGet,
  listTeamsApiV1LobbiesLobbyIdTeamsGet,
  removeTeamApiV1LobbiesLobbyIdTeamsTeamIdDelete,
  startLobbyApiV1LobbiesLobbyIdStartPost,
  updateLobbyPointsApiV1LobbiesLobbyIdPatch,
} from './generated/endpoints';
import type {
  LobbyDetailSchema,
  LobbyListItem,
  LobbyListResponse,
  LobbySchema,
  LobbySchemaStatus,
  TeamAdminListResponse,
  TeamAdminSchema,
} from './model';
import { unwrapOrval } from './unwrapOrval';

export type LobbyStatus = LobbySchemaStatus;
export type Lobby = LobbySchema;
export type { LobbyListItem };
export type LobbyDetail = LobbyDetailSchema;
export type TeamAdmin = TeamAdminSchema;

export async function listGameLobbies(
  gameId: string,
  status?: LobbyStatus,
): Promise<LobbyListItem[]> {
  const res = unwrapOrval<LobbyListResponse>(
    await listGameLobbiesApiV1GamesGameIdLobbiesGet(gameId, { status }),
  );
  return res.data;
}

export async function createLobby(gameId: string): Promise<Lobby> {
  return unwrapOrval<Lobby>(
    await createLobbyApiV1GamesGameIdLobbiesPost(gameId),
  );
}

export async function getLobby(lobbyId: string): Promise<LobbyDetail> {
  return unwrapOrval<LobbyDetail>(
    await getLobbyApiV1LobbiesLobbyIdGet(lobbyId),
  );
}

export async function updateLobbyPoints(
  lobbyId: string,
  pointsToVisit: number,
): Promise<LobbyDetail> {
  return unwrapOrval<LobbyDetail>(
    await updateLobbyPointsApiV1LobbiesLobbyIdPatch(lobbyId, {
      points_to_visit: pointsToVisit,
    }),
  );
}

export async function startLobby(lobbyId: string): Promise<Lobby> {
  return unwrapOrval<Lobby>(await startLobbyApiV1LobbiesLobbyIdStartPost(lobbyId));
}

export async function finishLobby(lobbyId: string): Promise<Lobby> {
  return unwrapOrval<Lobby>(
    await finishLobbyApiV1LobbiesLobbyIdFinishPost(lobbyId),
  );
}

export async function listLobbyTeams(lobbyId: string): Promise<TeamAdmin[]> {
  const res = unwrapOrval<TeamAdminListResponse>(
    await listTeamsApiV1LobbiesLobbyIdTeamsGet(lobbyId),
  );
  return res.data;
}

export async function kickTeam(
  lobbyId: string,
  teamId: string,
): Promise<TeamAdmin> {
  return unwrapOrval<TeamAdmin>(
    await kickTeamApiV1LobbiesLobbyIdTeamsTeamIdKickPost(lobbyId, teamId),
  );
}

export async function blockTeam(
  lobbyId: string,
  teamId: string,
): Promise<TeamAdmin> {
  return unwrapOrval<TeamAdmin>(
    await blockTeamApiV1LobbiesLobbyIdTeamsTeamIdBlockPost(lobbyId, teamId),
  );
}

export async function removeTeam(
  lobbyId: string,
  teamId: string,
): Promise<void> {
  await removeTeamApiV1LobbiesLobbyIdTeamsTeamIdDelete(lobbyId, teamId);
}