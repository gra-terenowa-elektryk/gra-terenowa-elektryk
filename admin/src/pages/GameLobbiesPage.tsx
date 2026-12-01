import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createLobby, listGameLobbies } from '../api/lobbies';
import { HttpError } from '../api/client';
import type { LobbyListItem } from '../api/lobbies';
import { Button } from '../components/Button';
import styles from './GameLobbiesPage.module.css';

function statusLabel(status: LobbyListItem['status']): string {
  switch (status) {
    case 'waiting':
      return 'Oczekiwanie';
    case 'active':
      return 'Aktywne';
    case 'finished':
      return 'Zakończone';
    default:
      return status;
  }
}

export function GameLobbiesPage() {
  const { gameId } = useParams();
  const [lobbies, setLobbies] = useState<LobbyListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!gameId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setLobbies(await listGameLobbies(gameId));
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się wczytać lobby.',
      );
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate() {
    if (!gameId) {
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await createLobby(gameId);
      await load();
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się utworzyć lobby.',
      );
    } finally {
      setCreating(false);
    }
  }

  if (!gameId) {
    return <p className={styles.muted}>Brak identyfikatora gry.</p>;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Lobby gry</h1>
        <Link to={`/games/${gameId}/editor`} className={styles.backLink}>
          ← Kreator
        </Link>
      </header>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <Button
        type="button"
        variant="primary"
        disabled={creating}
        onClick={() => void handleCreate()}
      >
        {creating ? 'Tworzenie…' : 'Utwórz lobby'}
      </Button>

      {loading ? (
        <p className={styles.muted}>Wczytywanie…</p>
      ) : lobbies.length === 0 ? (
        <p className={styles.muted}>Brak lobby — utwórz pierwsze, gdy gra jest opublikowana.</p>
      ) : (
        <ul className={styles.list}>
          {lobbies.map((lobby) => (
            <li key={lobby.id} className={styles.row}>
              <Link
                to={`/games/${gameId}/lobbies/${lobby.id}`}
                className={styles.code}
              >
                {lobby.join_code}
              </Link>
              <span>{statusLabel(lobby.status)}</span>
              <span className={styles.meta}>
                {lobby.team_count} drużyn ·{' '}
                {new Intl.DateTimeFormat('pl-PL', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(new Date(lobby.created_at))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}