import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'react-qr-code';
import {
  blockTeam,
  finishLobby,
  getLobby,
  kickTeam,
  listLobbyTeams,
  removeTeam,
  startLobby,
} from '../api/lobbies';
import type { LobbyDetail, TeamAdmin } from '../api/lobbies';
import { HttpError } from '../api/client';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { connectAdminLobbySocket } from '../realtime/socket';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  lobbyStatusLabel,
  originLabel,
  playStatusLabel,
  teamStatusLabel,
} from '@/lib/labels';

function formatSynced(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  return new Intl.DateTimeFormat('pl-PL', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

type PendingAction = {
  type: 'kick' | 'block' | 'remove';
  team: TeamAdmin;
};

export function LobbyDetailPage() {
  const { gameId, lobbyId } = useParams();
  const [lobby, setLobby] = useState<LobbyDetail | null>(null);
  const [teams, setTeams] = useState<TeamAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const load = useCallback(async () => {
    if (!lobbyId) {
      return;
    }
    setError(null);
    try {
      const [detail, teamRows] = await Promise.all([
        getLobby(lobbyId),
        listLobbyTeams(lobbyId),
      ]);
      setLobby(detail);
      setTeams(teamRows);
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się wczytać lobby.',
      );
    } finally {
      setLoading(false);
    }
  }, [lobbyId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!lobbyId) {
      return;
    }
    const refreshEvents = new Set([
      'lobby.team_joined',
      'lobby.team_removed',
      'lobby.team_kicked',
      'lobby.team_blocked',
      'lobby.started',
      'lobby.finished',
      'team.route_started',
      'leaderboard.updated',
    ]);
    return connectAdminLobbySocket(lobbyId, (envelope) => {
      if (refreshEvents.has(envelope.event)) {
        void load();
      }
    });
  }, [lobbyId, load]);

  const rankedTeams = useMemo(() => {
    return [...teams]
      .filter((team) => team.status === 'active')
      .sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }
        if (b.current_index !== a.current_index) {
          return b.current_index - a.current_index;
        }
        return (
          new Date(a.joined_at).getTime() - new Date(b.joined_at).getTime()
        );
      });
  }, [teams]);

  async function runAction(action: () => Promise<void>) {
    setActionBusy(true);
    setError(null);
    try {
      await action();
      await load();
      setPending(null);
    } catch (err) {
      setError(err instanceof HttpError ? err.message : 'Operacja nie powiodła się.');
    } finally {
      setActionBusy(false);
    }
  }

  if (!gameId || !lobbyId) {
    return <p className="text-forest-muted">Brak identyfikatora lobby.</p>;
  }

  if (loading && !lobby) {
    return <p className="text-forest-muted">Wczytywanie lobby…</p>;
  }

  if (!lobby) {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="destructive">{error ?? 'Nie znaleziono lobby.'}</Alert>
        <Button asChild variant="secondary">
          <Link to={`/games/${gameId}/lobbies`}>Wróć do listy lobby</Link>
        </Button>
      </div>
    );
  }

  const canStart = lobby.status === 'waiting' && lobby.active_team_count >= 1;
  const canFinish = lobby.status === 'active';
  const showRanking =
    lobby.status === 'active' || lobby.status === 'finished';

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1>Lobby</h1>
        <Button asChild variant="secondary">
          <Link to={`/games/${gameId}/lobbies/${lobbyId}/queue`}>
            Kolejka zdjęć
          </Link>
        </Button>
      </header>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <Card aria-labelledby="join-heading">
        <CardHeader>
          <CardTitle id="join-heading">Kod dołączenia</CardTitle>
          <CardDescription>
            {lobbyStatusLabel(lobby.status)} · {lobby.team_count} drużyn (
            {lobby.active_team_count} aktywnych)
          </CardDescription>
        </CardHeader>
        <CardContent className="items-center py-16">
          <div className="flex flex-col items-center gap-6">
            <QRCode
              value={lobby.join_code}
              size={160}
              fgColor="#1d4a35"
              bgColor="#eee5d4"
            />
            <p className="m-0 font-mono text-[length:var(--text-hero)] tracking-[0.2em] text-forest">
              {lobby.join_code}
            </p>
          </div>
        </CardContent>
      </Card>

      {showRanking && rankedTeams.length > 0 ? (
        <Card aria-labelledby="ranking-heading">
          <CardHeader>
            <CardTitle id="ranking-heading">Ranking</CardTitle>
            <CardDescription>
              Wynik z serwera; odświeża się przy zdarzeniach i co minutę.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {rankedTeams.map((team, index) => (
                <li
                  key={team.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-oat-line bg-oat px-4 py-3"
                >
                  <span className="font-mono tabular-nums">{index + 1}.</span>
                  <span className="font-semibold">{team.team_name}</span>
                  <span className="font-mono tabular-nums">
                    {team.score} pkt
                  </span>
                  <span className="text-sm text-forest-muted">
                    krok {team.current_index} · {playStatusLabel(team.play_status)}
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      <Card aria-labelledby="teams-heading">
        <CardHeader>
          <CardTitle id="teams-heading">Drużyny</CardTitle>
        </CardHeader>
        <CardContent>
          {teams.length === 0 ? (
            <p className="m-0 text-forest-muted">
              Brak drużyn — dołączą się z aplikacji mobilnej kodem lobby.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Drużyna</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Wynik</TableHead>
                  <TableHead>Sync</TableHead>
                  <TableHead>Akcje</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teams.map((team) => (
                  <TableRow key={team.id}>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="font-semibold">{team.team_name}</span>
                        <span className="flex flex-wrap gap-1">
                          <Badge>{originLabel(team.origin)}</Badge>
                          <span className="font-mono text-sm tabular-nums text-forest-muted">
                            {team.points_to_visit} pkt
                          </span>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 text-sm">
                        <span>{teamStatusLabel(team.status)}</span>
                        <span className="text-forest-muted">
                          {playStatusLabel(team.play_status)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">
                      {team.score} · krok {team.current_index} · podp.{' '}
                      {team.current_clues_used}
                    </TableCell>
                    <TableCell className="text-sm text-forest-muted">
                      {formatSynced(team.last_synced_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={team.status !== 'active' || actionBusy}
                          onClick={() => setPending({ type: 'kick', team })}
                        >
                          Wyrzuć
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={team.status !== 'active' || actionBusy}
                          onClick={() => setPending({ type: 'block', team })}
                        >
                          Zablokuj
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={actionBusy}
                          onClick={() => setPending({ type: 'remove', team })}
                        >
                          Usuń
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <div className="flex flex-col gap-3">
            {canStart ? (
              <Button
                type="button"
                variant="primary"
                disabled={actionBusy}
                onClick={() =>
                  void runAction(async () => {
                    await startLobby(lobbyId);
                  })
                }
              >
                Start lobby
              </Button>
            ) : null}
            {canFinish ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  disabled={actionBusy}
                  onClick={() =>
                    void runAction(async () => {
                      await finishLobby(lobbyId);
                    })
                  }
                >
                  Zakończ lobby
                </Button>
                <p className="m-0 text-sm text-forest-muted">
                  Drużyny bez zasięgu nadal mogą później wypchnąć trasę.
                </p>
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPending(null);
          }
        }}
        title={pendingTitle(pending)}
        description={pendingDescription(pending)}
        confirmLabel={pendingConfirm(pending)}
        busy={actionBusy}
        onConfirm={() => {
          if (!pending) {
            return;
          }
          const { type, team } = pending;
          void runAction(async () => {
            if (type === 'kick') {
              await kickTeam(lobbyId, team.id);
            } else if (type === 'block') {
              await blockTeam(lobbyId, team.id);
            } else {
              await removeTeam(lobbyId, team.id);
            }
          });
        }}
      />
    </div>
  );
}

function pendingTitle(pending: PendingAction | null): string {
  if (!pending) {
    return '';
  }
  switch (pending.type) {
    case 'kick':
      return `Wyrzucić drużynę ${pending.team.team_name}?`;
    case 'block':
      return `Zablokować drużynę ${pending.team.team_name}?`;
    case 'remove':
      return `Usunąć drużynę ${pending.team.team_name}?`;
    default: {
      const _exhaustive: never = pending.type;
      return _exhaustive;
    }
  }
}

function pendingDescription(pending: PendingAction | null): string {
  if (!pending) {
    return '';
  }
  switch (pending.type) {
    case 'kick':
      return 'Drużyna zobaczy ekran wykluczenia i nie wróci do tej rundy.';
    case 'block':
      return 'Drużyna nie dołączy ponownie do tego lobby.';
    case 'remove':
      return 'Usunięcie nie działa, jeśli drużyna ma już zgłoszenia.';
    default: {
      const _exhaustive: never = pending.type;
      return _exhaustive;
    }
  }
}

function pendingConfirm(pending: PendingAction | null): string {
  if (!pending) {
    return 'Potwierdź';
  }
  switch (pending.type) {
    case 'kick':
      return 'Wyrzuć';
    case 'block':
      return 'Zablokuj';
    case 'remove':
      return 'Usuń';
    default: {
      const _exhaustive: never = pending.type;
      return _exhaustive;
    }
  }
}

