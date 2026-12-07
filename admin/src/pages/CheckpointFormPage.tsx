import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createCheckpoint,
  deleteCheckpoint,
  getCheckpoint,
  updateCheckpoint,
} from '../api/checkpoints';
import { HttpError } from '../api/client';
import { getGame } from '../api/games';
import { DuoButton } from '../components/DuoButton';
import { CheckpointMap } from '../components/CheckpointMap';
import { CheckpointTasksPanel } from '../components/CheckpointTasksPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextArea } from '../components/TextArea';
import { TextField } from '../components/TextField';
import { maskPreview } from '../utils/letterMask';
import { Alert } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CHECKPOINT_CLUES_INTRO,
  CHECKPOINT_FIELDS,
} from '@/lib/checkpointCopy';
import { confirmByLabel, revealAsLabel } from '@/lib/labels';
import { FORK_EDIT_DESCRIPTION, FORK_EDIT_TITLE } from '@/lib/forkCopy';
import { UnsavedChangesDialog } from '@/lib/useUnsavedChanges';

/** Środek mapy dla nowego punktu (Płock). */
const DEFAULT_LAT = 52.5464;
const DEFAULT_LNG = 19.7055;
const DEFAULT_RADIUS = 50;

export function CheckpointFormPage() {
  const { gameId, checkpointId } = useParams();
  const navigate = useNavigate();
  const isNew = checkpointId === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [placeName, setPlaceName] = useState('');
  const [clueText, setClueText] = useState('');
  const [storyText, setStoryText] = useState('');
  const [extraClueText, setExtraClueText] = useState('');
  const [letterMask, setLetterMask] = useState('');
  const [confirmBy, setConfirmBy] = useState<'gps' | 'name' | 'either'>('gps');
  const [revealAs, setRevealAs] = useState<'route' | 'name'>('route');
  const [lat, setLat] = useState(String(DEFAULT_LAT));
  const [lng, setLng] = useState(String(DEFAULT_LNG));
  const [radiusM, setRadiusM] = useState(String(DEFAULT_RADIUS));

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [deleteForkOpen, setDeleteForkOpen] = useState(false);
  const [hasPlayHistory, setHasPlayHistory] = useState(false);
  const [gameArchived, setGameArchived] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  const [taskEditorOpen, setTaskEditorOpen] = useState(false);
  const [baseline, setBaseline] = useState<string | null>(isNew ? JSON.stringify(['', '', '', '', '', 'gps', 'route', String(DEFAULT_LAT), String(DEFAULT_LNG), String(DEFAULT_RADIUS)]) : null);
  const currentSnapshot = JSON.stringify([placeName, clueText, storyText, extraClueText, letterMask, confirmBy, revealAs, lat, lng, radiusM]);
  const dirty = baseline !== null && baseline !== currentSnapshot;

  const load = useCallback(async () => {
    if (!gameId || isNew || !checkpointId) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const cp = await getCheckpoint(gameId, checkpointId);
      setPlaceName(cp.place_name);
      setClueText(cp.clue_text);
      setStoryText(cp.story_text);
      setExtraClueText(cp.extra_clue_text);
      setLetterMask(cp.letter_mask);
      setConfirmBy(cp.confirm_by);
      setRevealAs(cp.reveal_as);
      setLat(String(cp.lat));
      setLng(String(cp.lng));
      setRadiusM(String(cp.radius_m));
      setBaseline(JSON.stringify([cp.place_name, cp.clue_text, cp.story_text, cp.extra_clue_text, cp.letter_mask, cp.confirm_by, cp.reveal_as, String(cp.lat), String(cp.lng), String(cp.radius_m)]));
    } catch (err) {
      setLoadError(
        err instanceof HttpError ? err.message : 'Nie udało się wczytać punktu.',
      );
    } finally {
      setLoading(false);
    }
  }, [checkpointId, gameId, isNew]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!gameId) return;
    void getGame(gameId)
      .then((game) => {
        setHasPlayHistory(Boolean(game.has_play_history));
        setGameArchived(game.status === 'archived');
      })
      .catch(() => {
        setHasPlayHistory(false);
        setGameArchived(false);
      });
  }, [gameId]);

  const previewMask = maskPreview(placeName, letterMask);
  const mapLat = lat.trim() && Number.isFinite(Number(lat)) ? Math.max(-90, Math.min(90, Number(lat))) : DEFAULT_LAT;
  const mapLng = lng.trim() && Number.isFinite(Number(lng)) ? Math.max(-180, Math.min(180, Number(lng))) : DEFAULT_LNG;

  const locked = gameArchived;

  function requestSave(event: FormEvent) {
    event.preventDefault();
    if (saving || deleting || locked) return;
    setSaveError(null);
    setSaveOpen(true);
  }

  function proceedAfterSaveConfirm() {
    setSaveOpen(false);
    if (hasPlayHistory) {
      setForkOpen(true);
      return;
    }
    void handleSave(false);
  }

  async function handleSave(forkIfPlayed: boolean) {
    if (!gameId) {
      setSaveOpen(false);
      setForkOpen(false);
      return;
    }
    if (saving || deleting || locked) {
      setSaveOpen(false);
      setForkOpen(false);
      return;
    }
    setSaveError(null);
    setSaving(true);

    const body = {
      place_name: placeName.trim(),
      clue_text: clueText.trim(),
      story_text: storyText,
      extra_clue_text: extraClueText,
      letter_mask: letterMask,
      confirm_by: confirmBy,
      reveal_as: revealAs,
      lat: Number(lat),
      lng: Number(lng),
      radius_m: Number(radiusM),
      fork_if_played: forkIfPlayed,
    };

    try {
      if (isNew) {
        const created = await createCheckpoint(gameId, body);
        const targetGameId = created.gameId;
        const targetCheckpointId = created.checkpoint.id;
        navigate(`/games/${targetGameId}/editor/checkpoints/${targetCheckpointId}`, {
          replace: true,
        });
      } else if (checkpointId) {
        const updated = await updateCheckpoint(gameId, checkpointId, body);
        setSavedMessage(
          updated.forked
            ? 'Utworzono kopię gry. Oryginał trafił do archiwum.'
            : 'Punkt został zapisany.',
        );
        const cp = updated.checkpoint;
        setBaseline(JSON.stringify([cp.place_name, cp.clue_text, cp.story_text, cp.extra_clue_text, cp.letter_mask, cp.confirm_by, cp.reveal_as, String(cp.lat), String(cp.lng), String(cp.radius_m)]));
        if (updated.forked) {
          navigate(`/games/${updated.gameId}/editor/checkpoints/${updated.checkpoint.id}`, {
            replace: true,
          });
        }
      }
    } catch (err) {
      if (err instanceof HttpError && err.code === 'game_archived') {
        setGameArchived(true);
      }
      if (err instanceof HttpError && err.details?.length) {
        setSaveError(err.details.map((d) => d.message).join(' '));
      } else {
        setSaveError(
          err instanceof HttpError ? err.message : err instanceof Error ? err.message : 'Nie udało się zapisać punktu.',
        );
      }
    } finally {
      setSaving(false);
      setSaveOpen(false);
      setForkOpen(false);
    }
  }

  function proceedAfterDeleteConfirm() {
    setDeleteOpen(false);
    if (hasPlayHistory) {
      setDeleteForkOpen(true);
      return;
    }
    void handleDelete(false);
  }

  async function handleDelete(forkIfPlayed: boolean) {
    if (!gameId || isNew || !checkpointId) {
      return;
    }
    setDeleting(true);
    setSaveError(null);
    try {
      const result = await deleteCheckpoint(gameId, checkpointId, forkIfPlayed);
      setDeleteOpen(false);
      setDeleteForkOpen(false);
      const targetGameId = result.forked && result.gameId ? result.gameId : gameId;
      navigate(`/games/${targetGameId}/editor`);
    } catch (err) {
      setSaveError(
        err instanceof HttpError ? err.message : 'Nie udało się usunąć punktu.',
      );
      if (err instanceof HttpError && err.code === 'game_archived') {
        setGameArchived(true);
      }
    } finally {
      setDeleting(false);
    }
  }

  if (!gameId) {
    return <p className="text-forest-muted">Brak identyfikatora gry.</p>;
  }

  if (loading) {
    return <p className="text-forest-muted">Wczytywanie formularza punktu…</p>;
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="destructive">{loadError}</Alert>
        <DuoButton asChild variant="secondary">
          <Link to={`/games/${gameId}/editor`}>Wróć do kreatora</Link>
        </DuoButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1>{isNew ? 'Nowy punkt' : 'Formularz punktu'}</h1>
      </header>
      {savedMessage ? <p role="status" className="m-0">{savedMessage}</p> : null}
      {dirty ? <p role="status" className="m-0 border-l-2 border-tomato pl-3">Masz niezapisane zmiany w punkcie.</p> : null}
      {gameArchived ? <Alert>Gra jest w archiwum i nie podlega edycji. Otwórz kopię utworzoną przy ostatniej zmianie albo użyj „Utwórz kopię gry” w <Link to={`/games/${gameId}/editor`}>kreatorze</Link>.</Alert> : null}
      {!gameArchived && hasPlayHistory ? <Alert>Ta gra ma historię rozgrywki. Przy zapisie zmian poprosimy o potwierdzenie — oryginał trafi do archiwum, a edycja będzie w nowej kopii.</Alert> : null}

      <form
        onSubmit={requestSave}
      >
        <fieldset disabled={saving || deleting || locked} className="m-0 grid min-w-0 gap-8 border-0 p-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Treść punktu</CardTitle>
            <CardDescription>{CHECKPOINT_CLUES_INTRO}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-6">
              <TextField
                label={CHECKPOINT_FIELDS.place_name.label}
                hint={CHECKPOINT_FIELDS.place_name.hint}
                name="place_name"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                maxLength={160}
                required
                error={saveError ?? undefined}
              />
              <TextArea
                label={CHECKPOINT_FIELDS.clue_text.label}
                hint={CHECKPOINT_FIELDS.clue_text.hint}
                name="clue_text"
                value={clueText}
                onChange={(e) => setClueText(e.target.value)}
                rows={4}
                required
              />
              <TextArea
                label={CHECKPOINT_FIELDS.story_text.label}
                hint={CHECKPOINT_FIELDS.story_text.hint}
                name="story_text"
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                rows={3}
              />
              <TextArea
                label={CHECKPOINT_FIELDS.extra_clue_text.label}
                hint={CHECKPOINT_FIELDS.extra_clue_text.hint}
                name="extra_clue_text"
                value={extraClueText}
                onChange={(e) => setExtraClueText(e.target.value)}
                rows={2}
              />
              <TextField
                label={CHECKPOINT_FIELDS.letter_mask.label}
                hint={CHECKPOINT_FIELDS.letter_mask.hint}
                name="letter_mask"
                value={letterMask}
                onChange={(e) => setLetterMask(e.target.value)}
                maxLength={200}
              />
              <p className="m-0 text-sm text-forest-muted">
                Podgląd skrótu (podpowiedź 1):{' '}
                <span className="font-mono text-forest">
                  {previewMask || '—'}
                </span>
              </p>
              <div className="flex flex-col gap-1">
                <Label htmlFor="confirm_by">
                  {CHECKPOINT_FIELDS.confirm_by.label}
                </Label>
                <p
                  id="confirm_by-hint"
                  className="m-0 text-sm text-forest-muted"
                >
                  {CHECKPOINT_FIELDS.confirm_by.hint}
                </p>
                <Select
                  value={confirmBy}
                  onValueChange={(value) =>
                    setConfirmBy(value as 'gps' | 'name' | 'either')
                  }
                >
                  <SelectTrigger id="confirm_by" aria-describedby="confirm_by-hint">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['gps', 'name', 'either'] as const).map((value) => (
                      <SelectItem key={value} value={value}>
                        {confirmByLabel(value)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="reveal_as">
                  {CHECKPOINT_FIELDS.reveal_as.label}
                </Label>
                <p id="reveal_as-hint" className="m-0 text-sm text-forest-muted">
                  {CHECKPOINT_FIELDS.reveal_as.hint}
                </p>
                <Select
                  value={revealAs}
                  onValueChange={(value) =>
                    setRevealAs(value as 'route' | 'name')
                  }
                >
                  <SelectTrigger id="reveal_as" aria-describedby="reveal_as-hint">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['route', 'name'] as const).map((value) => (
                      <SelectItem key={value} value={value}>
                        {revealAsLabel(value)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField
                  label="Szerokość (lat)"
                  name="lat"
                  type="number"
                  step="any"
                  className="font-mono"
                  min={-90}
                  max={90}
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                />
                <TextField
                  label="Długość (lng)"
                  name="lng"
                  type="number"
                  step="any"
                  className="font-mono"
                  min={-180}
                  max={180}
                  required
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                />
                <TextField
                  label="Promień (m)"
                  name="radius_m"
                  type="number"
                  min={1}
                  max={5000}
                  className="font-mono"
                  step={1}
                  required
                  value={radiusM}
                  onChange={(e) => setRadiusM(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <DuoButton type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Zapisywanie…' : 'Zapisz punkt'}
                </DuoButton>
                {!isNew ? (
                  <DuoButton
                    type="button"
                    variant="ghost"
                    disabled={deleting}
                    onClick={() => { setSaveError(null); setDeleteOpen(true); }}
                  >
                    Usuń punkt
                  </DuoButton>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Mapa</CardTitle>
          </CardHeader>
          <CardContent>
            <CheckpointMap
              lat={mapLat}
              lng={mapLng}
              radiusM={Math.max(1, Math.min(5000, Number(radiusM) || DEFAULT_RADIUS))}
              onPositionChange={(nextLat, nextLng) => {
                if (locked || saving || deleting) return;
                setLat(String(nextLat));
                setLng(String(nextLng));
              }}
            />
          </CardContent>
        </Card>
        </fieldset>
      </form>

      {!isNew && checkpointId ? (
        <CheckpointTasksPanel
          key={checkpointId}
          checkpointId={checkpointId}
          hasPlayHistory={hasPlayHistory}
          gameArchived={gameArchived}
          onForkNavigate={(nextGameId, nextCheckpointId) => {
            navigate(`/games/${nextGameId}/editor/checkpoints/${nextCheckpointId}`, { replace: true });
          }}
          onEditingChange={setTaskEditorOpen}
        />
      ) : (
        <p className="m-0 text-forest-muted">
          Zadania dodasz po pierwszym zapisaniu punktu.
        </p>
      )}

      <ConfirmDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title="Zapisać punkt?"
        description="Zapiszesz nazwę, wskazówki, współrzędne i promień tego punktu."
        confirmLabel="Zapisz punkt"
        tone="primary"
        busy={saving}
        error={saveError}
        onConfirm={proceedAfterSaveConfirm}
      />
      <ConfirmDialog
        open={forkOpen}
        onOpenChange={setForkOpen}
        title={FORK_EDIT_TITLE}
        description={FORK_EDIT_DESCRIPTION}
        confirmLabel="Zapisz w kopii"
        tone="primary"
        busy={saving}
        error={saveError}
        onConfirm={() => void handleSave(true)}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Usunąć ten punkt?"
        description="Zadania punktu znikną razem z nim."
        confirmLabel="Usuń punkt"
        busy={deleting}
        error={saveError}
        onConfirm={proceedAfterDeleteConfirm}
      />
      <ConfirmDialog
        open={deleteForkOpen}
        onOpenChange={setDeleteForkOpen}
        title={FORK_EDIT_TITLE}
        description={FORK_EDIT_DESCRIPTION}
        confirmLabel="Usuń w kopii"
        tone="primary"
        busy={deleting}
        error={saveError}
        onConfirm={() => void handleDelete(true)}
      />
      <UnsavedChangesDialog dirty={(dirty || taskEditorOpen) && !saving && !deleting} />
    </div>
  );
}
