import { useCallback, useEffect, useState } from 'react';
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
  updateLobbyPoints,
} from '../api/lobbies';
import type { LobbyDetail, TeamAdmin } from '../api/lobbies';
import { apiFetch, apiRequest, HttpError } from '../api/client';
import type { LeaderboardEntry, LeaderboardResponse } from '../api/model';
import { DuoButton } from '../components/DuoButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextField } from '../components/TextField';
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
  const [ranking, setRanking] = useState<LeaderboardEntry[]>([]);
  const [finishOpen, setFinishOpen] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [pointsInput, setPointsInput] = useState('');
  const [pointsDirty, setPointsDirty] = useState(false);
  const [pointsError, setPointsError] = useState<string | null>(null);
  const [pointsOpen, setPointsOpen] = useState(false);

  const load = useCallback(async () => {
    if (!lobbyId) {
      return;
    }
    setError(null);
    try {
      const [detail, teamRows, leaderboard] = await Promise.all([
        getLobby(lobbyId),
        listLobbyTeams(lobbyId),
        apiFetch<LeaderboardResponse>(`/lobbies/${lobbyId}/leaderboard`),
      ]);
      setLobby(detail);
      setTeams(teamRows);
      setRanking(leaderboard.data);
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
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!lobby || pointsDirty) {
      return;
    }
    setPointsInput(
      String(lobby.points_to_visit ?? lobby.checkpoint_count),
    );
  }, [lobby, pointsDirty]);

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
    }, () => void load());
  }, [lobbyId, load]);

  async function downloadReport() {
    setReportBusy(true);
    setError(null);
    try {
      const response = await apiRequest(`/lobbies/${lobbyId}/report.csv`);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `raport-erasmus-${lobbyId}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(err instanceof Error ? err.message : 'Nie udało się pobrać raportu.'); }
    finally { setReportBusy(false); }
  }

  async function runAction(action: () => Promise<void>) {
    setActionBusy(true);
    setError(null);
    try {
      await action();
      await load();
      setPending(null);
      setFinishOpen(false);
      setStartOpen(false);
      setPointsOpen(false);
      setPointsDirty(false);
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
        <DuoButton asChild variant="secondary">
          <Link to={`/games/${gameId}/lobbies`}>Wróć do listy lobby</Link>
        </DuoButton>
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
        <DuoButton variant="secondary" disabled={reportBusy} onClick={() => void downloadReport()}>{reportBusy ? 'Pobieranie…' : 'Pobierz raport CSV'}</DuoButton>
        <DuoButton asChild variant="secondary">
          <Link to={`/games/${gameId}/lobbies/${lobbyId}/queue`}>
            Kolejka zdjęć
          </Link>
        </DuoButton>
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
              aria-label={`Kod QR dołączenia do lobby ${lobby.join_code}`}
            />
            <p className="m-0 font-mono text-[length:var(--text-hero)] tracking-[0.2em] text-forest">
              {lobby.join_code}
            </p>
            <DuoButton variant="secondary" onClick={() => { if (!navigator.clipboard) { setCopyStatus('Kopiowanie wymaga HTTPS. Przepisz kod widoczny powyżej.'); return; } void navigator.clipboard.writeText(lobby.join_code).then(() => setCopyStatus('Kod skopiowany.')).catch(() => setCopyStatus('Nie udało się skopiować. Przepisz kod widoczny powyżej.')); }}>Kopiuj kod</DuoButton>
            {copyStatus ? <p role="status" className="m-0 text-sm">{copyStatus}</p> : null}
          </div>
        </CardContent>
      </Card>

      <Card aria-labelledby="route-length-heading">
        <CardHeader>
          <CardTitle id="route-length-heading">Długość trasy</CardTitle>
          <CardDescription>
            Każda drużyna odwiedzi tyle punktów. W grze jest{' '}
            {lobby.checkpoint_count}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {lobby.status === 'waiting' ? (
            <form
              className="flex max-w-xs flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                const count = Number(pointsInput);
                if (
                  !Number.isInteger(count) ||
                  count < 1 ||
                  count > lobby.checkpoint_count
                ) {
                  setPointsError(
                    `Wpisz liczbę od 1 do ${lobby.checkpoint_count}.`,
                  );
                  return;
                }
                setPointsError(null);
                setError(null);
                setPointsOpen(true);
              }}
            >
              <TextField
                name="points_to_visit"
                type="number"
                min={1}
                max={lobby.checkpoint_count}
                inputMode="numeric"
                label="Punkty na trasie"
                value={pointsInput}
                error={pointsError ?? undefined}
                onChange={(event) => {
                  setPointsDirty(true);
                  setPointsInput(event.target.value);
                }}
              />
              <DuoButton type="submit" variant="primary" disabled={actionBusy}>
                Zapisz długość
              </DuoButton>
            </form>
          ) : (
            <p className="m-0 font-mono tabular-nums">
              {lobby.points_to_visit ?? lobby.checkpoint_count} punktów
            </p>
          )}
        </CardContent>
      </Card>

      {showRanking && ranking.length > 0 ? (
        <Card aria-labelledby="ranking-heading">
          <CardHeader>
            <CardTitle id="ranking-heading">Ranking</CardTitle>
            <CardDescription>
              Oficjalna kolejność z serwera: wynik, ukończone punkty, czas dołączenia. Odświeżanie na żywo i co 15 sekund.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {ranking.map((team, index) => (
                <li
                  key={team.team_id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-oat-line bg-oat px-4 py-3"
                >
                  <span className="font-mono tabular-nums">{index + 1}.</span>
                  <span className="font-semibold">{team.team_name}</span>
                  <span className="font-mono tabular-nums">
                    {team.score} pkt
                  </span>
                  <span className="text-sm text-forest-muted">
                    ukończone punkty: {team.closed_steps}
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
          <CardDescription>Na telefonie przesuń tabelę w bok, aby zobaczyć akcje drużyny. Wyniki obejmują dane przesłane na serwer.</CardDescription>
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
                            {team.points_to_visit} miejsc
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
                        <DuoButton
                          type="button"
                          variant="ghost"
                          disabled={team.status !== 'active' || actionBusy}
                          onClick={() => { setError(null); setPending({ type: 'kick', team }); }}
                        >
                          Wyrzuć
                        </DuoButton>
                        <DuoButton
                          type="button"
                          variant="ghost"
                          disabled={team.status !== 'active' || actionBusy}
                          onClick={() => { setError(null); setPending({ type: 'block', team }); }}
                        >
                          Zablokuj
                        </DuoButton>
                        <DuoButton
                          type="button"
                          variant="ghost"
                          disabled={actionBusy}
                          onClick={() => { setError(null); setPending({ type: 'remove', team }); }}
                        >
                          Usuń
                        </DuoButton>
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
            {lobby.status === 'waiting' && !canStart ? <p className="m-0 text-forest-muted">Udostępnij kod drużynom. Grę uruchomisz, gdy dołączy co najmniej jedna drużyna.</p> : null}
            {canStart ? (
              <DuoButton
                type="button"
                variant="primary"
                disabled={actionBusy}
                onClick={() => {
                  setError(null);
                  setStartOpen(true);
                }}
              >
                Start lobby
              </DuoButton>
            ) : null}
            {canFinish ? (
              <>
                <DuoButton
                  type="button"
                  variant="primary"
                  disabled={actionBusy}
                  onClick={() => { setError(null); setFinishOpen(true); }}
                >
                  Zakończ lobby
                </DuoButton>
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
        error={error}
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
      <ConfirmDialog
        open={pointsOpen}
        onOpenChange={setPointsOpen}
        title="Zapisać długość trasy?"
        description={`Drużyny w poczekalni dostaną trasę o długości ${pointsInput}.`}
        confirmLabel="Zapisz"
        tone="primary"
        busy={actionBusy}
        error={error}
        onConfirm={() =>
          void runAction(async () => {
            await updateLobbyPoints(lobbyId, Number(pointsInput));
          })
        }
      />
      <ConfirmDialog open={startOpen} onOpenChange={setStartOpen} title="Uruchomić lobby?" description="Drużyny będą mogły rozpocząć trasę. Treść gry zostanie zablokowana na czas aktywnego lobby." confirmLabel="Start lobby" tone="primary" busy={actionBusy} error={error} onConfirm={() => void runAction(async () => { await startLobby(lobbyId); })} />
      <ConfirmDialog open={finishOpen} onOpenChange={setFinishOpen} title="Zakończyć lobby?" description="Nowe drużyny nie będą mogły dołączyć ani rozpocząć trasy. Drużyny grające offline nadal będą mogły przesłać swoje wyniki." confirmLabel="Zakończ lobby" busy={actionBusy} error={error} onConfirm={() => void runAction(async () => { await finishLobby(lobbyId); })} />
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

