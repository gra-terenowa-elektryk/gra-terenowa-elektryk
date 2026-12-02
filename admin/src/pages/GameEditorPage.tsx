import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getGame,
  publishGame,
  revertGameToDraft,
  updateGameMetadata,
  updateGameScoring,
} from '../api/games';
import { HttpError } from '../api/client';
import type { ApiErrorDetail, GameDetail, GameScoring } from '../api/types';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextArea } from '../components/TextArea';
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
import { gameStatusLabel } from '@/lib/labels';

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

  const [publishBusy, setPublishBusy] = useState(false);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);
  const [publishDetails, setPublishDetails] = useState<ApiErrorDetail[]>([]);
  const [revertOpen, setRevertOpen] = useState(false);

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

  async function handlePublish() {
    if (!gameId) {
      return;
    }
    setPublishBusy(true);
    setPublishMessage(null);
    setPublishDetails([]);
    try {
      await publishGame(gameId);
      await load();
      setPublishMessage('Gra została opublikowana.');
    } catch (err) {
      if (err instanceof HttpError) {
        setPublishMessage(err.message);
        if (err.details?.length) {
          setPublishDetails(err.details);
        }
        if (err.code === 'game_in_use') {
          await load();
        }
      } else {
        setPublishMessage('Nie udało się opublikować gry.');
      }
    } finally {
      setPublishBusy(false);
    }
  }

  async function handleRevert() {
    if (!gameId) {
      return;
    }
    setPublishBusy(true);
    setPublishMessage(null);
    setPublishDetails([]);
    try {
      await revertGameToDraft(gameId);
      await load();
      setPublishMessage('Gra wróciła do statusu szkic.');
      setRevertOpen(false);
    } catch (err) {
      if (err instanceof HttpError) {
        setPublishMessage(err.message);
      } else {
        setPublishMessage('Nie udało się cofnąć do szkicu.');
      }
    } finally {
      setPublishBusy(false);
    }
  }

  if (!gameId) {
    return <p className="text-forest-muted">Brak identyfikatora gry.</p>;
  }

  if (loading) {
    return <p className="text-forest-muted">Wczytywanie kreatora…</p>;
  }

  if (loadError || !game) {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="destructive">{loadError ?? 'Nie znaleziono gry.'}</Alert>
        <Button asChild variant="secondary">
          <Link to="/">Wróć do listy</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1>Kreator gry</h1>
          <Badge>{gameStatusLabel(game.status)}</Badge>
        </div>
        <p className="m-0 text-forest-muted">
          Metryka i punktacja zapisują się osobno, żeby błąd punktacji nie
          odrzucał tytułu i zasad.
        </p>
      </header>

      <Card aria-labelledby="metryka-heading">
        <CardHeader>
          <CardTitle id="metryka-heading">Metryka</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex max-w-2xl flex-col gap-6" onSubmit={saveMetadata}>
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
            <div>
              <Button type="submit" variant="secondary" disabled={metaSaving}>
                {metaSaving ? 'Zapisywanie…' : 'Zapisz metrykę'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card aria-labelledby="scoring-heading">
        <CardHeader>
          <CardTitle id="scoring-heading">Punktacja</CardTitle>
        </CardHeader>
        <CardContent>
          {scoringLocked ? (
            <p className="m-0 text-forest-muted" role="status">
              Pola punktacji są tylko do odczytu — aktywne lobby blokuje zmiany.
            </p>
          ) : null}
          <form className="flex max-w-lg flex-col gap-6" onSubmit={saveScoring}>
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
                    className="font-mono"
                    value={String(scoring[key])}
                    onChange={(e) => updateScoringField(key, e.target.value)}
                    disabled={scoringLocked}
                    error={index === 0 ? (scoringError ?? undefined) : undefined}
                  />
                ))
              : null}
            <div>
              <Button
                type="submit"
                variant="secondary"
                disabled={scoringSaving || scoringLocked || !scoring}
              >
                {scoringSaving ? 'Zapisywanie…' : 'Zapisz punktację'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card aria-labelledby="points-heading">
        <CardHeader>
          <CardTitle id="points-heading">Punkty</CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <Button asChild variant="secondary">
              <Link to={`/games/${gameId}/editor/checkpoints/new`}>
                Dodaj punkt
              </Link>
            </Button>
          </div>
          {(game.checkpoints ?? []).length === 0 ? (
            <p className="m-0 text-forest-muted">
              Brak punktów — dodaj pierwszy punkt na trasie.
            </p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {(game.checkpoints ?? []).map((cp) => (
                <li
                  key={cp.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-oat-line bg-oat px-4 py-3"
                >
                  <span className="font-mono text-forest-muted">
                    {cp.sort_order}.
                  </span>
                  <Link
                    to={`/games/${gameId}/editor/checkpoints/${cp.id}`}
                    className="flex-1 font-semibold no-underline hover:underline"
                  >
                    {cp.place_name}
                  </Link>
                  <span className="font-mono text-sm tabular-nums text-forest-muted">
                    {(cp.tasks ?? []).length} zadań · promień {cp.radius_m} m
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card aria-labelledby="publish-heading">
        <CardHeader>
          <CardTitle id="publish-heading">Publikacja</CardTitle>
          <CardDescription>
            Publikacja wymaga co najmniej jednego punktu i co najmniej jednego
            zadania na każdym punkcie.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {publishMessage ? (
            <Alert
              variant={publishDetails.length > 0 ? 'destructive' : 'default'}
            >
              {publishMessage}
            </Alert>
          ) : null}
          {publishDetails.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {publishDetails.map((d, index) => (
                <li key={`${d.field}-${index}`}>
                  <span className="font-mono">{d.field}</span>
                  {d.checkpoint_id ? (
                    <>
                      {' '}
                      · punkt{' '}
                      <Link
                        to={`/games/${gameId}/editor/checkpoints/${d.checkpoint_id}`}
                      >
                        {d.checkpoint_id}
                      </Link>
                    </>
                  ) : null}
                  {' — '}
                  {d.message}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            {game.status === 'draft' ? (
              <Button
                type="button"
                variant="primary"
                disabled={publishBusy}
                onClick={() => void handlePublish()}
              >
                {publishBusy ? 'Publikowanie…' : 'Opublikuj grę'}
              </Button>
            ) : (
              <>
                <p className="m-0 text-forest-muted" role="status">
                  Status opublikowana — można zakładać lobby.
                </p>
                <Button asChild variant="secondary">
                  <Link to={`/games/${gameId}/lobbies`}>Lobby</Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={publishBusy}
                  onClick={() => setRevertOpen(true)}
                >
                  Cofnij do szkicu
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={revertOpen}
        onOpenChange={setRevertOpen}
        title="Cofnąć grę do szkicu?"
        description="Lobby waiting lub active zablokuje tę akcję."
        confirmLabel="Cofnij do szkicu"
        busy={publishBusy}
        onConfirm={() => void handleRevert()}
      />
    </div>
  );
}
