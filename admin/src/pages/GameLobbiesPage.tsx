import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createLobby, listGameLobbies } from '../api/lobbies';
import { HttpError } from '../api/client';
import type { LobbyListItem } from '../api/lobbies';
import { DuoButton } from '../components/DuoButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { lobbyStatusLabel } from '@/lib/labels';

export function GameLobbiesPage() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const [lobbies, setLobbies] = useState<LobbyListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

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
      const created = await createLobby(gameId);
      navigate(`/games/${gameId}/lobbies/${created.id}`);
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się utworzyć lobby.',
      );
    } finally {
      setCreating(false);
      setCreateOpen(false);
    }
  }

  if (!gameId) {
    return <p className="text-forest-muted">Brak identyfikatora gry.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1>Lobby gry</h1>
        <p className="m-0 text-forest-muted">
          Kod QR i lista drużyn są na ekranie konkretnego lobby.
        </p>
      </header>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Nowe lobby</CardTitle>
          <CardDescription>
            Gra musi być opublikowana, żeby utworzyć lobby.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DuoButton
            type="button"
            variant="primary"
            disabled={creating}
            onClick={() => { setError(null); setCreateOpen(true); }}
          >
            {creating ? 'Tworzenie…' : 'Utwórz lobby'}
          </DuoButton>
        </CardContent>
      </Card>

      <Card aria-labelledby="lobbies-heading">
        <CardHeader>
          <CardTitle id="lobbies-heading">Lobby</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="m-0 text-forest-muted">Wczytywanie…</p>
          ) : lobbies.length === 0 ? (
            <p className="m-0 text-forest-muted">
              Brak lobby — utwórz pierwsze, gdy gra jest opublikowana.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {lobbies.map((lobby) => (
                <li
                  key={lobby.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-oat-line bg-oat px-4 py-3"
                >
                  <Link
                    to={`/games/${gameId}/lobbies/${lobby.id}`}
                    className="font-mono text-xl font-semibold tracking-[0.2em] no-underline hover:underline"
                  >
                    {lobby.join_code}
                  </Link>
                  <Badge>{lobbyStatusLabel(lobby.status)}</Badge>
                  <span className="text-sm text-forest-muted">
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
        </CardContent>
      </Card>
      <ConfirmDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Utworzyć lobby?"
        description="Drużyny dołączą kodem z ekranu lobby. Gra musi być opublikowana."
        confirmLabel="Utwórz lobby"
        tone="primary"
        busy={creating}
        error={error}
        onConfirm={() => void handleCreate()}
      />
    </div>
  );
}
