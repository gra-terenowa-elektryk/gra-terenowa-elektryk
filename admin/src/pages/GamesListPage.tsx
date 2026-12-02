import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createGame, listGames } from '../api/games';
import { HttpError } from '../api/client';
import type { GameListItem, GameStatus } from '../api/types';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { gameStatusLabel } from '@/lib/labels';

const STATUS_OPTIONS: Array<{ value: 'all' | GameStatus; label: string }> = [
  { value: 'all', label: 'Wszystkie statusy' },
  { value: 'draft', label: 'Szkic' },
  { value: 'published', label: 'Opublikowana' },
];

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('pl-PL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function GamesListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status') as GameStatus | null;
  const qParam = searchParams.get('q') ?? '';

  const [games, setGames] = useState<GameListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [filterQ, setFilterQ] = useState(qParam);
  const [filterStatus, setFilterStatus] = useState<'all' | GameStatus>(
    statusParam === 'draft' || statusParam === 'published' ? statusParam : 'all',
  );

  const loadGames = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const result = await listGames({
        status: statusParam ?? undefined,
        q: qParam || undefined,
      });
      setGames(result.data);
    } catch (err) {
      const message =
        err instanceof HttpError
          ? err.message
          : 'Nie udało się wczytać listy gier.';
      setListError(message);
      setGames([]);
    } finally {
      setLoading(false);
    }
  }, [qParam, statusParam]);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (filterStatus !== 'all') {
      next.set('status', filterStatus);
    }
    if (filterQ.trim()) {
      next.set('q', filterQ.trim());
    }
    setSearchParams(next, { replace: true });
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setCreateError(null);
    const title = newTitle.trim();
    if (!title) {
      setCreateError('Tytuł jest wymagany.');
      return;
    }
    setCreating(true);
    try {
      const game = await createGame({
        title,
        description: newDescription.trim(),
        welcome_text: '',
        rules_text: '',
      });
      setNewTitle('');
      setNewDescription('');
      navigate(`/games/${game.id}/editor`);
    } catch (err) {
      if (err instanceof HttpError && err.details?.length) {
        setCreateError(err.details.map((d) => d.message).join(' '));
      } else {
        setCreateError(
          err instanceof Error ? err.message : 'Nie udało się utworzyć gry.',
        );
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1>Lista gier</h1>
        <p className="m-0 text-forest-muted">
          Filtruj według statusu i tytułu. Pusty wynik zostaje na tej stronie.
        </p>
      </header>

      <Card aria-labelledby="filter-heading">
        <CardHeader>
          <CardTitle id="filter-heading">Filtr</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex max-w-lg flex-col gap-6" onSubmit={applyFilters}>
            <TextField
              label="Szukaj w tytule"
              name="q"
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              autoComplete="off"
            />
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-forest" htmlFor="status">
                Status
              </label>
              <Select
                value={filterStatus}
                onValueChange={(value) =>
                  setFilterStatus(value as 'all' | GameStatus)
                }
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Button type="submit" variant="secondary">
                Zastosuj filtr
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card aria-labelledby="new-game-heading">
        <CardHeader>
          <CardTitle id="new-game-heading">Nowa gra</CardTitle>
          <CardDescription>
            Tytuł wystarczy na start — resztę uzupełnisz w kreatorze.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex max-w-lg flex-col gap-6" onSubmit={handleCreate}>
            <TextField
              label="Tytuł"
              name="title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={120}
              required
              error={createError ?? undefined}
            />
            <TextField
              label="Opis"
              name="description"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              maxLength={4000}
            />
            <div>
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? 'Tworzenie…' : 'Utwórz i otwórz kreator'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card aria-labelledby="games-heading">
        <CardHeader>
          <CardTitle id="games-heading">Gry</CardTitle>
        </CardHeader>
        <CardContent>
          {listError ? <Alert variant="destructive">{listError}</Alert> : null}
          {loading ? (
            <p className="m-0 text-forest-muted">Wczytywanie…</p>
          ) : games.length === 0 ? (
            <p className="m-0 text-forest-muted">
              Brak gier dla wybranego filtra. Zmień filtr albo utwórz nową grę.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {games.map((game) => (
                <li
                  key={game.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-oat-line bg-oat px-4 py-3"
                >
                  <div className="flex min-w-48 flex-1 flex-wrap items-center gap-2">
                    <Link
                      to={`/games/${game.id}/editor`}
                      className="font-semibold text-forest no-underline hover:underline"
                    >
                      {game.title}
                    </Link>
                    <Badge>{gameStatusLabel(game.status)}</Badge>
                  </div>
                  <div className="flex flex-col gap-1 text-sm">
                    <span className="font-mono tabular-nums">
                      {game.checkpoint_count} punktów
                    </span>
                    <span className="text-forest-muted">
                      {formatDate(game.updated_at)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="secondary">
                      <Link to={`/games/${game.id}/editor`}>Kreator</Link>
                    </Button>
                    <Button asChild variant="ghost">
                      <Link to={`/games/${game.id}/lobbies`}>Lobby</Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
