import type { FormEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  FileEdit,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createGame, listGames } from '../api/games';
import { HttpError } from '../api/client';
import type { GameListItem, GameStatus } from '../api/types';
import { DuoButton } from '../components/DuoButton';
import { Alert } from '@/components/ui/alert';
import { APP_NAME } from '@/lib/branding';
import { gameStatusLabel } from '@/lib/labels';

const STATUS_TABS: Array<{ value: 'all' | GameStatus; label: string }> = [
  { value: 'all', label: 'Wszystkie' },
  { value: 'published', label: 'Opublikowane' },
  { value: 'draft', label: 'Szkice' },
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
  const [createModalOpen, setCreateModalOpen] = useState(false);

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

  function applySearch(event: FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    if (filterStatus !== 'all') {
      next.set('status', filterStatus);
    } else {
      next.delete('status');
    }
    if (filterQ.trim()) {
      next.set('q', filterQ.trim());
    } else {
      next.delete('q');
    }
    setSearchParams(next, { replace: true });
  }

  function setStatusTab(status: 'all' | GameStatus) {
    setFilterStatus(status);
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    if (status !== 'all') {
      next.set('status', status);
    } else {
      next.delete('status');
    }
    setSearchParams(next, { replace: true });
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      setCreateError('Tytuł jest wymagany.');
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
      setCreateModalOpen(false);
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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {APP_NAME} — lista gier
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Przygotuj trasę w Płocku, otwórz lobby z kodem QR i poprowadź
            drużyny po mieście.
          </p>
        </div>
        <DuoButton
          variant="primary"
          size="md"
          onClick={() => {
            setCreateError(null);
            setCreateModalOpen(true);
          }}
        >
          <Plus className="h-5 w-5" aria-hidden />
          Nowa gra
        </DuoButton>
      </div>

      <div
        className="grid grid-cols-1 gap-4 rounded-2xl border-2 border-slate-200 bg-white p-5 md:grid-cols-3 md:divide-x md:divide-slate-100"
        aria-label="Jak przygotować wydarzenie"
      >
        <div className="flex items-start gap-3 md:min-w-0 md:pr-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-duo-green-soft font-display text-sm font-extrabold text-duo-green-text">
            1
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900">
              Przygotuj grę
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Dodaj miejsca na mapie, wskazówki i zadania dla drużyn.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 md:min-w-0 md:px-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-duo-blue-soft font-display text-sm font-extrabold text-duo-blue-text">
            2
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900">
              Zaproś drużyny
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Opublikuj grę i udostępnij 6-znakowy kod lub kod QR.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 md:min-w-0 md:pl-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-duo-gold-soft font-display text-sm font-extrabold text-duo-gold-text">
            3
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900">
              Prowadź wydarzenie
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Start gry, ocena zdjęć i raport CSV.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form
          className="relative max-w-md flex-1"
          onSubmit={applySearch}
          role="search"
        >
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            type="search"
            name="q"
            value={filterQ}
            onChange={(e) => setFilterQ(e.target.value)}
            placeholder="Szukaj po tytule…"
            autoComplete="off"
            className="h-11 w-full rounded-xl border-2 border-slate-200 bg-white pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-duo-blue-dark focus:outline-none"
          />
        </form>

        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1"
          role="tablist"
          aria-label="Filtr statusu gry"
        >
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={filterStatus === tab.value}
              onClick={() => setStatusTab(tab.value)}
              className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                filterStatus === tab.value
                  ? 'border-white bg-white text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {listError ? (
        <Alert variant="destructive">{listError}</Alert>
      ) : null}

      {loading ? (
        <p className="m-0 text-sm text-slate-600" role="status">
          Wczytywanie…
        </p>
      ) : games.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-10 text-center">
          <Compass className="mx-auto mb-3 h-10 w-10 text-slate-400" aria-hidden />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Brak pasujących gier
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Zmień kryteria wyszukiwania lub utwórz nową grę.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white divide-y divide-slate-100">
          {games.map((game) => (
            <article
              key={game.id}
              className="flex flex-col gap-4 p-5 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      game.status === 'published'
                        ? 'text-[#2E8600]'
                        : game.status === 'archived'
                          ? 'text-slate-500'
                          : 'text-[#7A4F01]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                    {gameStatusLabel(game.status)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="tabular-nums text-slate-500">
                    {game.checkpoint_count}{' '}
                    {game.checkpoint_count === 1 ? 'punkt' : 'punktów'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="tabular-nums text-slate-500">
                    {formatDate(game.updated_at)}
                  </span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  <Link
                    to={`/games/${game.id}/editor`}
                    className="text-inherit no-underline hover:underline"
                  >
                    {game.title}
                  </Link>
                </h2>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <DuoButton asChild variant="secondary" size="sm">
                  <Link to={`/games/${game.id}/editor`}>
                    <FileEdit className="text-[#0B74B8]" aria-hidden />
                    Kreator
                  </Link>
                </DuoButton>
                <DuoButton asChild variant="blue" size="sm">
                  <Link to={`/games/${game.id}/lobbies`}>
                    <Users className="h-4 w-4" aria-hidden />
                    Lobby
                  </Link>
                </DuoButton>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && (totalPages > 1 || pageParam > 1) ? (
        <nav
          className="flex flex-wrap items-center gap-3"
          aria-label="Strony listy gier"
        >
          <DuoButton
            variant="secondary"
            size="sm"
            disabled={loading || pageParam <= 1}
            onClick={() => changePage(pageParam - 1)}
          >
            Poprzednia
          </DuoButton>
          <span className="text-sm text-slate-600" role="status">
            Strona {pageParam} z {totalPages}
            {total > 0 ? ` · ${total} gier` : ''}
          </span>
          <DuoButton
            variant="secondary"
            size="sm"
            disabled={loading || pageParam >= totalPages}
            onClick={() => changePage(pageParam + 1)}
          >
            Następna
          </DuoButton>
        </nav>
      ) : null}

      {listError ? (
        <DuoButton variant="secondary" onClick={() => void loadGames()}>
          Spróbuj ponownie
        </DuoButton>
      ) : null}

      {createModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="w-full max-w-lg rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Utwórz nową grę
              </h2>
              <button
                type="button"
                aria-label="Zamknij"
                onClick={() => setCreateModalOpen(false)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <p className="mb-5 text-sm text-slate-600">
              Tytuł wystarczy na start — punkty trasy, wskazówki i punktację
              uzupełnisz w kreatorze.
            </p>
            {createError ? (
              <Alert variant="destructive" className="mb-4">
                {createError}
              </Alert>
            ) : null}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="new-game-title"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Tytuł gry
                </label>
                <input
                  id="new-game-title"
                  type="text"
                  required
                  maxLength={120}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="np. Tajemnice Wzgórza Tumskiego"
                  className="h-12 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 focus:border-duo-blue-dark focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="new-game-desc"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Krótki opis (opcjonalnie)
                </label>
                <textarea
                  id="new-game-desc"
                  rows={3}
                  maxLength={4000}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Kilka słów o trasie i grupie docelowej…"
                  className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-900 focus:border-duo-blue-dark focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <DuoButton
                type="button"
                variant="secondary"
                onClick={() => setCreateModalOpen(false)}
              >
                Anuluj
              </DuoButton>
              <DuoButton type="submit" variant="primary" disabled={creating}>
                {creating ? 'Tworzenie…' : 'Utwórz i otwórz kreator'}
              </DuoButton>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
