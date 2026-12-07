import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  deleteGame,
  getGame,
  publishGame,
  revertGameToDraft,
  updateGameMetadata,
  updateGameScoring,
} from '../api/games';
import { apiRequest, HttpError } from '../api/client';
import type { GameSchema } from '../api/model';
import type { ApiErrorDetail, GameDetail, GameScoring } from '../api/types';
import { DuoButton } from '../components/DuoButton';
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
import { SCORING_FIELDS } from '@/lib/checkpointCopy';
import { gameStatusLabel } from '@/lib/labels';
import { FORK_EDIT_DESCRIPTION, FORK_EDIT_TITLE } from '@/lib/forkCopy';
import { UnsavedChangesDialog } from '@/lib/useUnsavedChanges';

export function GameEditorPage() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const [game, setGame] = useState<GameDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [welcomeText, setWelcomeText] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaSaving, setMetaSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');

  const [scoring, setScoring] = useState<GameScoring | null>(null);
  const [scoringLocked, setScoringLocked] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);
  const [scoringSaving, setScoringSaving] = useState(false);

  const [publishBusy, setPublishBusy] = useState(false);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);
  const [publishDetails, setPublishDetails] = useState<ApiErrorDetail[]>([]);
  const [revertOpen, setRevertOpen] = useState(false);
  const [metaConfirmOpen, setMetaConfirmOpen] = useState(false);
  const [scoringConfirmOpen, setScoringConfirmOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [duplicateBusy, setDuplicateBusy] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [metaForkOpen, setMetaForkOpen] = useState(false);
  const [scoringForkOpen, setScoringForkOpen] = useState(false);
  const metadataDirty = Boolean(game && (title !== game.title || description !== game.description || welcomeText !== game.welcome_text || rulesText !== game.rules_text));
  const scoringDirty = Boolean(game && scoring && SCORING_FIELDS.some(({ key }) => scoring[key] !== game.scoring[key]));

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

  function requestMetadataSave(event: FormEvent) {
    event.preventDefault();
    setMetaError(null);
    setMetaConfirmOpen(true);
  }

  const archived = game?.status === 'archived';
  const hasPlayHistory = Boolean(game?.has_play_history);

  function proceedMetadataSave() {
    setMetaConfirmOpen(false);
    if (hasPlayHistory) {
      setMetaForkOpen(true);
      return;
    }
    void saveMetadata(false);
  }

  async function saveMetadata(forkIfPlayed: boolean) {
    if (!gameId) {
      setMetaConfirmOpen(false);
      setMetaForkOpen(false);
      return;
    }
    setMetaError(null);
    setMetaSaving(true);
    try {
      const updated = await updateGameMetadata(gameId, {
        title: title.trim(),
        description,
        welcome_text: welcomeText,
        rules_text: rulesText,
        fork_if_played: forkIfPlayed,
      });
      if (updated.forked) {
        navigate(`/games/${updated.gameId}/editor`);
        return;
      }
      setGame((current) => (current ? { ...current, ...updated.game } : current));
      setTitle(updated.game.title);
      setSavedMessage('Zapisano opis i zasady gry.');
    } catch (err) {
      setMetaError(
        err instanceof HttpError
          ? err.message
          : 'Nie udało się zapisać metryki.',
      );
    } finally {
      setMetaSaving(false);
      setMetaConfirmOpen(false);
      setMetaForkOpen(false);
    }
  }

  function requestScoringSave(event: FormEvent) {
    event.preventDefault();
    setScoringError(null);
    setScoringConfirmOpen(true);
  }

  function proceedScoringSave() {
    setScoringConfirmOpen(false);
    if (hasPlayHistory) {
      setScoringForkOpen(true);
      return;
    }
    void saveScoring(false);
  }

  async function saveScoring(forkIfPlayed: boolean) {
    if (!gameId || !scoring) {
      setScoringConfirmOpen(false);
      setScoringForkOpen(false);
      return;
    }
    setScoringError(null);
    setScoringSaving(true);
    try {
      const updated = await updateGameScoring(gameId, {
        scoring,
        fork_if_played: forkIfPlayed,
      });
      if (updated.forked) {
        navigate(`/games/${updated.gameId}/editor`);
        return;
      }
      setGame((current) => (current ? { ...current, ...updated.game } : current));
      setSavedMessage('Zapisano punktację.');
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
      setScoringConfirmOpen(false);
      setScoringForkOpen(false);
    }
  }

  function updateScoringField(key: keyof GameScoring, raw: string) {
    const value = Math.max(0, Number.parseInt(raw, 10) || 0);
    setScoring((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function discardChanges() {
    if (!game) return;
    setTitle(game.title);
    setDescription(game.description);
    setWelcomeText(game.welcome_text);
    setRulesText(game.rules_text);
    setScoring({ ...game.scoring });
    setMetaError(null);
    setScoringError(null);
    setDiscardOpen(false);
  }

  async function handleDelete() {
    if (
      !gameId
      || deleteBusy
      || metadataDirty
      || scoringDirty
      || hasPlayHistory
    ) {
      setDeleteOpen(false);
      return;
    }
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteGame(gameId);
      navigate('/');
    } catch (err) {
      setDeleteError(
        err instanceof HttpError ? err.message : 'Nie udało się usunąć gry.',
      );
    } finally {
      setDeleteBusy(false);
      setDeleteOpen(false);
    }
  }

  async function handleDuplicate() {
    if (!gameId || duplicateBusy || metadataDirty || scoringDirty) {
      setDuplicateOpen(false);
      return;
    }
    setDuplicateBusy(true);
    setDuplicateError(null);
    try {
      const response = await apiRequest(`/games/${gameId}/duplicate`, { method: 'POST' });
      const copied = await response.json() as GameSchema;
      navigate(`/games/${copied.id}/editor`);
    } catch (err) {
      setDuplicateError(err instanceof Error ? err.message : 'Nie udało się utworzyć kopii gry.');
    } finally {
      setDuplicateBusy(false);
      setDuplicateOpen(false);
    }
  }

  async function handlePublish() {
    if (!gameId) {
      setPublishOpen(false);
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
      setPublishOpen(false);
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
        <DuoButton asChild variant="secondary">
          <Link to="/">Wróć do listy</Link>
        </DuoButton>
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
          Dodaj opis, zasady i punkty trasy. Gdy wszystko będzie gotowe, opublikuj grę i otwórz lobby dla drużyn.
        </p>
      </header>
      {savedMessage ? <p className="m-0" role="status">{savedMessage}</p> : null}
      {archived ? <Alert>Gra jest w archiwum — treść tylko do odczytu. Kopię bez archiwizacji utworzysz przyciskiem poniżej.</Alert> : null}
      {!archived && hasPlayHistory ? <Alert>Ta gra ma historię rozgrywki. Przy zapisie zmian poprosimy o potwierdzenie — oryginał trafi do archiwum, a edycja będzie w nowej kopii.</Alert> : null}
      {metadataDirty || scoringDirty ? <div className="flex flex-wrap items-center gap-3 border-l-2 border-tomato pl-3"><p className="m-0" role="status">Masz niezapisane zmiany. Zapisz je lub odrzuć przed utworzeniem kopii i wyjściem z kreatora.</p><DuoButton variant="ghost" onClick={() => setDiscardOpen(true)}>Odrzuć niezapisane zmiany</DuoButton></div> : null}

      <Card aria-labelledby="duplicate-heading">
        <CardHeader>
          <CardTitle id="duplicate-heading">Gra na kolejne wydarzenie</CardTitle>
          <CardDescription>Po rozpoczęciu pierwszej trasy treść i punktacja pozostają zamrożone, aby zachować historię wyników. Utwórz kopię, aby przygotować kolejną edycję lub zmienić zakończoną grę. Kopia zawiera punkty i zadania, ale nie przenosi lobby, drużyn ani wyników.</CardDescription>
        </CardHeader>
        <CardContent>
          {duplicateError ? <Alert variant="destructive">{duplicateError}</Alert> : null}
          <div><DuoButton type="button" variant="secondary" disabled={duplicateBusy || metadataDirty || scoringDirty || metaSaving || scoringSaving || publishBusy} onClick={() => { setDuplicateError(null); setDuplicateOpen(true); }}>{duplicateBusy ? 'Tworzenie kopii…' : 'Utwórz kopię gry'}</DuoButton></div>
        </CardContent>
      </Card>

      <Card aria-labelledby="metryka-heading">
        <CardHeader>
          <CardTitle id="metryka-heading">Opis i zasady</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex max-w-2xl flex-col gap-6" onSubmit={requestMetadataSave}>
            <fieldset disabled={archived || metaSaving || duplicateBusy} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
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
              <DuoButton type="submit" variant="secondary" disabled={metaSaving}>
                {metaSaving ? 'Zapisywanie…' : 'Zapisz opis i zasady'}
              </DuoButton>
            </div>
            </fieldset>
          </form>
        </CardContent>
      </Card>

      <Card aria-labelledby="scoring-heading">
        <CardHeader>
          <CardTitle id="scoring-heading">Punktacja</CardTitle>
          <CardDescription>
            Wartości domyślne dla całej gry. Kary za podpowiedzi dotyczą tylko
            mieszkańców; goście nie kupują podpowiedzi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {scoringLocked ? (
            <p className="m-0 text-forest-muted" role="status">
              {archived ? 'Punktacja pozostaje zachowana dla historii wyników.' : hasPlayHistory ? 'Przy zapisie z historią rozgrywki utworzysz edytowalną kopię.' : 'Punktacja jest edytowalna.'}
            </p>
          ) : null}
          <form className="flex max-w-lg flex-col gap-6" onSubmit={requestScoringSave}>
            {scoring
              ? SCORING_FIELDS.map(({ key, label, hint }, index) => (
                  <TextField
                    key={key}
                    label={label}
                    hint={hint}
                    name={key}
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    className="font-mono"
                    value={String(scoring[key])}
                    onChange={(e) => updateScoringField(key, e.target.value)}
                    disabled={scoringLocked || archived || duplicateBusy || scoringSaving}
                    error={index === 0 ? (scoringError ?? undefined) : undefined}
                  />
                ))
              : null}
            <div>
              <DuoButton
                type="submit"
                variant="secondary"
                disabled={scoringSaving || scoringLocked || archived || duplicateBusy || !scoring}
              >
                {scoringSaving ? 'Zapisywanie…' : 'Zapisz punktację'}
              </DuoButton>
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
            <DuoButton asChild variant="secondary">
              <Link to={`/games/${gameId}/editor/checkpoints/new`}>
                Dodaj punkt
              </Link>
            </DuoButton>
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
              <DuoButton
                type="button"
                variant="primary"
                disabled={publishBusy || metadataDirty || scoringDirty || metaSaving || scoringSaving}
                onClick={() => { setPublishMessage(null); setPublishDetails([]); setPublishOpen(true); }}
              >
                {publishBusy ? 'Publikowanie…' : 'Opublikuj grę'}
              </DuoButton>
            ) : (
              <>
                <p className="m-0 text-forest-muted" role="status">
                  Status opublikowana — można zakładać lobby.
                </p>
                <DuoButton asChild variant="secondary">
                  <Link to={`/games/${gameId}/lobbies`}>Lobby</Link>
                </DuoButton>
                <DuoButton
                  type="button"
                  variant="ghost"
                  disabled={publishBusy || archived}
                  onClick={() => setRevertOpen(true)}
                >
                  Cofnij do szkicu
                </DuoButton>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card aria-labelledby="delete-heading">
        <CardHeader>
          <CardTitle id="delete-heading">Usuń grę</CardTitle>
          <CardDescription>
            {hasPlayHistory
              ? 'Gry z historią rozgrywki nie można usunąć — wyniki i lobby pozostają przy oryginalnej grze.'
              : 'Trwale usuwa grę wraz z punktami, zadaniami i powiązanymi lobby. Tej operacji nie cofniesz.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {deleteError ? (
            <Alert variant="destructive">{deleteError}</Alert>
          ) : null}
          <div>
            <DuoButton
              type="button"
              variant="danger"
              disabled={
                hasPlayHistory
                || deleteBusy
                || metadataDirty
                || scoringDirty
                || metaSaving
                || scoringSaving
                || publishBusy
                || duplicateBusy
              }
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              {deleteBusy ? 'Usuwanie…' : 'Usuń grę'}
            </DuoButton>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={metaConfirmOpen}
        onOpenChange={setMetaConfirmOpen}
        title="Zapisać opis i zasady?"
        description="Zapiszesz tytuł, opis, tekst powitalny i zasady. Niezapisana punktacja zostanie bez zmian."
        confirmLabel="Zapisz opis i zasady"
        tone="primary"
        busy={metaSaving}
        error={metaError}
        onConfirm={proceedMetadataSave}
      />
      <ConfirmDialog
        open={scoringConfirmOpen}
        onOpenChange={setScoringConfirmOpen}
        title="Zapisać punktację?"
        description="Zapiszesz wartości punktacji. Niezapisany opis i zasady zostaną bez zmian."
        confirmLabel="Zapisz punktację"
        tone="primary"
        busy={scoringSaving}
        error={scoringError}
        onConfirm={proceedScoringSave}
      />
      <ConfirmDialog
        open={metaForkOpen}
        onOpenChange={setMetaForkOpen}
        title={FORK_EDIT_TITLE}
        description={FORK_EDIT_DESCRIPTION}
        confirmLabel="Zapisz w kopii"
        tone="primary"
        busy={metaSaving}
        error={metaError}
        onConfirm={() => void saveMetadata(true)}
      />
      <ConfirmDialog
        open={scoringForkOpen}
        onOpenChange={setScoringForkOpen}
        title={FORK_EDIT_TITLE}
        description={FORK_EDIT_DESCRIPTION}
        confirmLabel="Zapisz w kopii"
        tone="primary"
        busy={scoringSaving}
        error={scoringError}
        onConfirm={() => void saveScoring(true)}
      />
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Odrzucić niezapisane zmiany?"
        description="Opis, zasady i punktacja wrócą do ostatniej wersji zapisanej na serwerze."
        confirmLabel="Odrzuć niezapisane zmiany"
        onConfirm={discardChanges}
      />
      <ConfirmDialog
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        title="Utworzyć kopię gry?"
        description="Nowy szkic dostanie własne punkty i zadania. Lobby, drużyny i wyniki zostaną przy oryginalnej grze."
        confirmLabel="Utwórz kopię gry"
        tone="primary"
        busy={duplicateBusy}
        error={duplicateError}
        onConfirm={() => void handleDuplicate()}
      />
      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Opublikować grę?"
        description="Po publikacji będzie można zakładać lobby dla drużyn."
        confirmLabel="Opublikuj grę"
        tone="primary"
        busy={publishBusy}
        error={publishDetails.length > 0 ? null : publishMessage}
        onConfirm={() => void handlePublish()}
      />
      <ConfirmDialog
        open={revertOpen}
        onOpenChange={setRevertOpen}
        title="Cofnąć grę do szkicu?"
        description="Lobby waiting lub active zablokuje tę akcję."
        confirmLabel="Cofnij do szkicu"
        busy={publishBusy}
        error={publishMessage}
        onConfirm={() => void handleRevert()}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Usunąć grę na stałe?"
        description="Znikną wszystkie punkty, zadania i nieużyte lobby tej gry. Nie da się tego cofnąć."
        confirmLabel="Usuń grę"
        busy={deleteBusy}
        error={deleteError}
        onConfirm={() => void handleDelete()}
      />
      <UnsavedChangesDialog dirty={metadataDirty || scoringDirty} />
    </div>
  );
}
