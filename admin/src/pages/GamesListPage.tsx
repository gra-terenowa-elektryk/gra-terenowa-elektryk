import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createGame, listGames } from '../api/games';
import { HttpError } from '../api/client';
import type { GameListItem, GameStatus } from '../api/types';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import styles from './GamesListPage.module.css';

const STATUS_OPTIONS: Array<{ value: '' | GameStatus; label: string }> = [
  { value: '', label: 'Wszystkie statusy' },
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
  const [filterStatus, setFilterStatus] = useState<'' | GameStatus>(
    statusParam === 'draft' || statusParam === 'published' ? statusParam : '',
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
    if (filterStatus) {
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
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Lista gier</h1>
        <p className={styles.lead}>
          Filtruj według statusu i tytułu. Pusty wynik zostaje na tej stronie.
        </p>
      </header>

      <section className={styles.section} aria-labelledby="filter-heading">
        <h2 id="filter-heading" className={styles.sectionTitle}>
          Filtr
        </h2>
        <form className={styles.filterForm} onSubmit={applyFilters}>
          <TextField
            label="Szukaj w tytule"
            name="q"
            value={filterQ}
            onChange={(e) => setFilterQ(e.target.value)}
            autoComplete="off"
          />
          <div className={styles.fieldBlock}>
            <label className={styles.selectLabel} htmlFor="status">
              Status
            </label>
            <select
              id="status"
              name="status"
              className={styles.select}
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(e.target.value as '' | GameStatus)
              }
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filterActions}>
            <Button type="submit" variant="secondary">
              Zastosuj filtr
            </Button>
          </div>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="new-game-heading">
        <h2 id="new-game-heading" className={styles.sectionTitle}>
          Nowa gra
        </h2>
        <form className={styles.createForm} onSubmit={handleCreate}>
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
          <Button type="submit" variant="primary" disabled={creating}>
            {creating ? 'Tworzenie…' : 'Utwórz i otwórz kreator'}
          </Button>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="games-heading">
        <h2 id="games-heading" className={styles.sectionTitle}>
          Gry
        </h2>
        {listError ? (
          <p className={styles.listError} role="alert">
            {listError}
          </p>
        ) : null}
        {loading ? (
          <p className={styles.muted}>Wczytywanie…</p>
        ) : games.length === 0 ? (
          <p className={styles.muted}>
            Brak gier dla wybranego filtra. Zmień filtr albo utwórz nową grę.
          </p>
        ) : (
          <ul className={styles.gameList}>
            {games.map((game) => (
              <li key={game.id} className={styles.gameRow}>
                <div className={styles.gameMain}>
                  <Link
                    to={`/games/${game.id}/editor`}
                    className={styles.gameTitle}
                  >
                    {game.title}
                  </Link>
                  <span className={styles.statusBadge}>
                    {game.status === 'draft' ? 'Szkic' : 'Opublikowana'}
                  </span>
                </div>
                <div className={styles.gameMeta}>
                  <span className={styles.mono}>
                    {game.checkpoint_count} punktów
                  </span>
                  <span className={styles.muted}>
                    {formatDate(game.updated_at)}
                  </span>
                </div>
                <div className={styles.rowActions}>
                  <Link to={`/games/${game.id}/editor`}>
                    <Button variant="secondary">Kreator</Button>
                  </Link>
                  <Link to={`/games/${game.id}/lobbies`}>
                    <Button variant="ghost">Lobby</Button>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}