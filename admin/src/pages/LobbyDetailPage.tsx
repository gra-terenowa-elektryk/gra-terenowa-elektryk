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
import { connectAdminLobbySocket } from '../realtime/socket';
import styles from './LobbyDetailPage.module.css';

function formatSynced(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  return new Intl.DateTimeFormat('pl-PL', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function LobbyDetailPage() {
  const { gameId, lobbyId } = useParams();
  const [lobby, setLobby] = useState<LobbyDetail | null>(null);
  const [teams, setTeams] = useState<TeamAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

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
    } catch (err) {
      setError(err instanceof HttpError ? err.message : 'Operacja nie powiodła się.');
    } finally {
      setActionBusy(false);
    }
  }

  if (!gameId || !lobbyId) {
    return <p className={styles.muted}>Brak identyfikatora lobby.</p>;
  }

  if (loading && !lobby) {
    return <p className={styles.muted}>Wczytywanie lobby…</p>;
  }

  if (!lobby) {
    return (
      <div className={styles.page}>
        <p className={styles.error} role="alert">
          {error ?? 'Nie znaleziono lobby.'}
        </p>
        <Link to={`/games/${gameId}/lobbies`}>
          <Button variant="secondary">Wróć do listy lobby</Button>
        </Link>
      </div>
    );
  }

  const canStart = lobby.status === 'waiting' && lobby.active_team_count >= 1;
  const canFinish = lobby.status === 'active';
  const showRanking =
    lobby.status === 'active' || lobby.status === 'finished';

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Lobby</h1>
        <div className={styles.headerLinks}>
          <Link to={`/games/${gameId}/lobbies`} className={styles.backLink}>
            ← Lista lobby
          </Link>
          <Link to={`/games/${gameId}/lobbies/${lobbyId}/queue`}>
            <Button type="button" variant="secondary">
              Kolejka zdjęć
            </Button>
          </Link>
        </div>
      </header>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <section className={styles.qrSection} aria-labelledby="join-heading">
        <h2 id="join-heading" className={styles.sectionTitle}>
          Kod dołączenia
        </h2>
        <div className={styles.qrBlock}>
          <QRCode value={lobby.join_code} size={160} fgColor="#1d4a35" bgColor="#eee5d4" />
          <p className={styles.joinCode}>{lobby.join_code}</p>
        </div>
        <p className={styles.muted}>
          Status: {lobby.status} · {lobby.team_count} drużyn (
          {lobby.active_team_count} aktywnych)
        </p>
      </section>

      {showRanking && rankedTeams.length > 0 ? (
        <section className={styles.section} aria-labelledby="ranking-heading">
          <h2 id="ranking-heading" className={styles.sectionTitle}>
            Ranking
          </h2>
          <p className={styles.muted}>
            Wynik z serwera; odświeża się przy zdarzeniach i co minutę.
          </p>
          <ol className={styles.rankList}>
            {rankedTeams.map((team, index) => (
              <li key={team.id} className={styles.rankRow}>
                <span className={styles.rankPlace}>{index + 1}.</span>
                <span className={styles.teamName}>{team.team_name}</span>
                <span className={`${styles.mono} ${styles.rankScore}`}>
                  {team.score} pkt
                </span>
                <span className={styles.muted}>
                  krok {team.current_index} · {team.play_status}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="teams-heading">
        <h2 id="teams-heading" className={styles.sectionTitle}>
          Drużyny
        </h2>
        {teams.length === 0 ? (
          <p className={styles.muted}>
            Brak drużyn — dołączą się z aplikacji mobilnej kodem lobby.
          </p>
        ) : (
          <ul className={styles.teamList}>
            {teams.map((team) => (
              <li key={team.id} className={styles.teamRow}>
                <div className={styles.teamMain}>
                  <span className={styles.teamName}>{team.team_name}</span>
                  <span className={styles.badge}>{team.origin}</span>
                  <span className={styles.mono}>
                    {team.points_to_visit} pkt · {team.play_status}
                  </span>
                </div>
                <div className={styles.teamStats}>
                  <span className={styles.mono}>wynik {team.score}</span>
                  <span className={styles.mono}>krok {team.current_index}</span>
                  <span className={styles.mono}>
                    podpowiedzi {team.current_clues_used}
                  </span>
                  <span className={styles.muted}>
                    sync {formatSynced(team.last_synced_at)}
                  </span>
                </div>
                <div className={styles.teamActions}>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={team.status !== 'active' || actionBusy}
                    onClick={() =>
                      void runAction(async () => {
                        await kickTeam(lobbyId, team.id);
                      })
                    }
                  >
                    Wyrzuć
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={team.status !== 'active' || actionBusy}
                    onClick={() =>
                      void runAction(async () => {
                        await blockTeam(lobbyId, team.id);
                      })
                    }
                  >
                    Zablokuj
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={actionBusy}
                    onClick={() =>
                      void runAction(async () => {
                        await removeTeam(lobbyId, team.id);
                      })
                    }
                  >
                    Usuń
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.lobbyActions}>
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
              <p className={styles.muted}>
                Drużyny bez zasięgu nadal mogą później wypchnąć trasę.
              </p>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}