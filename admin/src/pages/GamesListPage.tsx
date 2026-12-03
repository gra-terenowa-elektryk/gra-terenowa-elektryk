import type { FormEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createGame, listGames } from '../api/games';
import { HttpError } from '../api/client';
import type { GameListItem, GameStatus } from '../api/types';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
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
  { value: 'archived', label: 'Archiwum' },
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

  const statusRaw = searchParams.get('status');
  const statusParam =
    statusRaw === 'draft' || statusRaw === 'published' || statusRaw === 'archived'
      ? statusRaw
      : null;
  const qParam = searchParams.get('q') ?? '';
  const pageParam = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const requestId = useRef(0);

  const [games, setGames] = useState<GameListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const [filterQ, setFilterQ] = useState(qParam);
  const [filterStatus, setFilterStatus] = useState<'all' | GameStatus>(
    statusParam === 'draft' || statusParam === 'published' || statusParam === 'archived'
      ? statusParam
      : 'all',
  );

  const loadGames = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setListError(null);
    try {
      const result = await listGames({
        status: statusParam ?? undefined,
        q: qParam || undefined,
        page: pageParam,
      });
      if (id !== requestId.current) return;
      setGames(result.data);
      setTotal(result.meta.total);
      setTotalPages(result.meta.total_pages);
    } catch (err) {
      if (id !== requestId.current) return;
      const message =
        err instanceof HttpError
          ? err.message
          : 'Nie udało się wczytać listy gier.';
      setListError(message);
      setGames([]);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [qParam, statusParam, pageParam]);

  useEffect(() => {
    void loadGames();
    return () => { requestId.current += 1; };
  }, [loadGames]);

  useEffect(() => {
    setFilterQ(qParam);
    setFilterStatus(statusParam ?? 'all');
  }, [qParam, statusParam]);

  function changePage(page: number) {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(page));
    setSearchParams(next);
  }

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

  function requestCreate(event: FormEvent) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      setCreateError('Tytuł jest wymagany.');
      return;
    }
    setCreateError(null);
    setCreateOpen(true);
  }

  async function handleCreate() {
    const title = newTitle.trim();
    if (!title) {
      setCreateError('Tytuł jest wymagany.');
      setCreateOpen(false);
      return;
    }
    setCreateError(null);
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
      setCreateOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1>Lista gier</h1>
        <p className="m-0 text-forest-muted">
          Przygotuj trasę w Płocku, zaproś drużyny i poprowadź wspólną przygodę.
        </p>
      </header>

      <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-3" aria-label="Jak przygotować wydarzenie">
        <li className="border-l-2 border-forest pl-4"><strong>1. Przygotuj grę</strong><p className="m-0 text-sm text-forest-muted">Dodaj miejsca, wskazówki i zadania.</p></li>
        <li className="border-l-2 border-oat-line pl-4"><strong>2. Zaproś drużyny</strong><p className="m-0 text-sm text-forest-muted">Opublikuj grę i udostępnij kod lobby.</p></li>
        <li className="border-l-2 border-oat-line pl-4"><strong>3. Prowadź wydarzenie</strong><p className="m-0 text-sm text-forest-muted">Uruchom grę, oceniaj zdjęcia i pobierz raport.</p></li>
      </ol>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-stretch">

      <Card className="h-full" aria-labelledby="filter-heading">
        <CardHeader>
          <CardTitle id="filter-heading">Filtr</CardTitle>
          <CardDescription>
            Ogranicz listę po tytule lub statusie.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          <form
            className="flex h-full max-w-lg flex-col gap-6"
            onSubmit={applyFilters}
          >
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
            <div className="mt-auto">
              <Button type="submit" variant="secondary">
                Zastosuj filtr
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="h-full" aria-labelledby="new-game-heading">
        <CardHeader>
          <CardTitle id="new-game-heading">Nowa gra</CardTitle>
          <CardDescription>
            Tytuł wystarczy na start — resztę uzupełnisz w kreatorze.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          <form
            className="flex h-full max-w-lg flex-col gap-6"
            onSubmit={requestCreate}
          >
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
            <div className="mt-auto">
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? 'Tworzenie…' : 'Utwórz i otwórz kreator'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      </div>

      <Card aria-labelledby="games-heading">
        <CardHeader>
          <CardTitle id="games-heading">Gry {!loading && !listError ? `(${total})` : ''}</CardTitle>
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
          {totalPages > 1 || pageParam > 1 ? <nav className="mt-6 flex flex-wrap items-center gap-3" aria-label="Strony listy gier">
            <Button variant="secondary" disabled={loading || pageParam <= 1} onClick={() => changePage(pageParam - 1)}>Poprzednia</Button>
            <span role="status">Strona {pageParam} z {totalPages}</span>
            <Button variant="secondary" disabled={loading || pageParam >= totalPages} onClick={() => changePage(pageParam + 1)}>Następna</Button>
          </nav> : null}
          {listError ? <Button variant="secondary" onClick={() => void loadGames()}>Spróbuj ponownie</Button> : null}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Utworzyć grę?"
        description="Powstanie szkic i otworzy się kreator trasy."
        confirmLabel="Utwórz i otwórz kreator"
        tone="primary"
        busy={creating}
        error={createError}
        onConfirm={() => void handleCreate()}
      />
    </div>
  );
}
