import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getGame, updateGameMetadata, updateGameScoring } from '../api/games';
import { HttpError } from '../api/client';
import type { GameDetail, GameScoring } from '../api/types';
import { Button } from '../components/Button';
import { TextArea } from '../components/TextArea';
import { TextField } from '../components/TextField';
import styles from './GameEditorPage.module.css';

const SCORING_FIELDS: Array<{ key: keyof GameScoring; label: string }> = [
  { key: 'discovery_base', label: 'Baza odkrycia' },
  { key: 'task_base', label: 'Baza zadania' },
  { key: 'clue_1_cost', label: 'Koszt podpowiedzi 1' },
  { key: 'clue_2_cost', label: 'Koszt podpowiedzi 2' },
  { key: 'task_skip_cost', label: 'Koszt pominięcia zadań' },
];

export function GameEditorPage() {
  const { gameId } = useParams();
  const [game, setGame] = useState<GameDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [welcomeText, setWelcomeText] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaSaving, setMetaSaving] = useState(false);

  const [scoring, setScoring] = useState<GameScoring | null>(null);
  const [scoringLocked, setScoringLocked] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);
  const [scoringSaving, setScoringSaving] = useState(false);

  const load = useCallback(async () => {
    if (!gameId) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const detail = await getGame(gameId);
      setGame(detail);
      setTitle(detail.title);
      setDescription(detail.description);
      setWelcomeText(detail.welcome_text);
      setRulesText(detail.rules_text);
      setScoring({ ...detail.scoring });
    } catch (err) {
      setLoadError(
        err instanceof HttpError ? err.message : 'Nie udało się wczytać gry.',
      );
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveMetadata(event: FormEvent) {
    event.preventDefault();
    if (!gameId) {
      return;
    }
    setMetaError(null);
    setMetaSaving(true);
    try {
      await updateGameMetadata(gameId, {
        title: title.trim(),
        description,
        welcome_text: welcomeText,
        rules_text: rulesText,
      });
      await load();
    } catch (err) {
      setMetaError(
        err instanceof HttpError
          ? err.message
          : 'Nie udało się zapisać metryki.',
      );
    } finally {
      setMetaSaving(false);
    }
  }

  async function saveScoring(event: FormEvent) {
    event.preventDefault();
    if (!gameId || !scoring) {
      return;
    }
    setScoringError(null);
    setScoringSaving(true);
    try {
      await updateGameScoring(gameId, { scoring });
      await load();
    } catch (err) {
      if (err instanceof HttpError && err.code === 'scoring_locked') {
        setScoringLocked(true);
      }
      setScoringError(
        err instanceof HttpError
          ? err.message
          : 'Nie udało się zapisać punktacji.',
      );
    } finally {
      setScoringSaving(false);
    }
  }

  function updateScoringField(key: keyof GameScoring, raw: string) {
    const value = Math.max(0, Number.parseInt(raw, 10) || 0);
    setScoring((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  if (!gameId) {
    return <p className={styles.muted}>Brak identyfikatora gry.</p>;
  }

  if (loading) {
    return <p className={styles.muted}>Wczytywanie kreatora…</p>;
  }

  if (loadError || !game) {
    return (
      <div className={styles.page}>
        <p className={styles.error} role="alert">
          {loadError ?? 'Nie znaleziono gry.'}
        </p>
        <Link to="/">
          <Button variant="secondary">Wróć do listy</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div className={styles.titleRow}>
          <h1>Kreator gry</h1>
          <span className={styles.status}>
            {game.status === 'draft' ? 'Szkic' : 'Opublikowana'}
          </span>
        </div>
        <p className={styles.muted}>
          Metryka i punktacja zapisują się osobno, żeby błąd punktacji nie
          odrzucał tytułu i zasad.
        </p>
        <Link to="/" className={styles.backLink}>
          ← Lista gier
        </Link>
      </header>

      <section className={styles.section} aria-labelledby="metryka-heading">
        <h2 id="metryka-heading" className={styles.sectionTitle}>
          Metryka
        </h2>
        <form className={styles.form} onSubmit={saveMetadata}>
          <TextField
            label="Tytuł"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            error={metaError ?? undefined}
          />
          <TextArea
            label="Opis"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
          <TextArea
            label="Tekst powitalny"
            name="welcome_text"
            value={welcomeText}
            onChange={(e) => setWelcomeText(e.target.value)}
            rows={4}
          />
          <TextArea
            label="Zasady"
            name="rules_text"
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
            rows={6}
          />
          <Button type="submit" variant="secondary" disabled={metaSaving}>
            {metaSaving ? 'Zapisywanie…' : 'Zapisz metrykę'}
          </Button>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="scoring-heading">
        <h2 id="scoring-heading" className={styles.sectionTitle}>
          Punktacja
        </h2>
        {scoringLocked ? (
          <p className={styles.lockNote} role="status">
            Pola punktacji są tylko do odczytu — aktywne lobby blokuje zmiany.
          </p>
        ) : null}
        <form className={styles.form} onSubmit={saveScoring}>
          {scoring
            ? SCORING_FIELDS.map(({ key, label }, index) => (
                <TextField
                  key={key}
                  label={label}
                  name={key}
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  className={styles.monoField}
                  value={String(scoring[key])}
                  onChange={(e) => updateScoringField(key, e.target.value)}
                  disabled={scoringLocked}
                  error={index === 0 ? (scoringError ?? undefined) : undefined}
                />
              ))
            : null}
          <Button
            type="submit"
            variant="secondary"
            disabled={scoringSaving || scoringLocked || !scoring}
          >
            {scoringSaving ? 'Zapisywanie…' : 'Zapisz punktację'}
          </Button>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="points-heading">
        <h2 id="points-heading" className={styles.sectionTitle}>
          Punkty
        </h2>
        <div className={styles.pointsToolbar}>
          <Link to={`/games/${gameId}/editor/checkpoints/new`}>
            <Button variant="primary">Dodaj punkt</Button>
          </Link>
        </div>
        {game.checkpoints.length === 0 ? (
          <p className={styles.muted}>Brak punktów — dodaj pierwszy punkt na trasie.</p>
        ) : (
          <ol className={styles.checkpointList}>
            {game.checkpoints.map((cp) => (
              <li key={cp.id} className={styles.checkpointRow}>
                <span className={styles.order}>{cp.sort_order}.</span>
                <Link
                  to={`/games/${gameId}/editor/checkpoints/${cp.id}`}
                  className={styles.placeName}
                >
                  {cp.place_name}
                </Link>
                <span className={styles.mono}>
                  {cp.tasks.length} zadań · promień {cp.radius_m} m
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}