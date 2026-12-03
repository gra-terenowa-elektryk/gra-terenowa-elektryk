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
import { Button } from '../components/Button';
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
  const [locked, setLocked] = useState(false);
  const [archived, setArchived] = useState(false);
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

  const previewMask = maskPreview(placeName, letterMask);
  const mapLat = lat.trim() && Number.isFinite(Number(lat)) ? Math.max(-90, Math.min(90, Number(lat))) : DEFAULT_LAT;
  const mapLng = lng.trim() && Number.isFinite(Number(lng)) ? Math.max(-180, Math.min(180, Number(lng))) : DEFAULT_LNG;

  function requestSave(event: FormEvent) {
    event.preventDefault();
    if (saving || deleting || locked) return;
    setSaveError(null);
    setSaveOpen(true);
  }

  async function handleSave() {
    if (!gameId) {
      setSaveOpen(false);
      return;
    }
    if (saving || deleting || locked) {
      setSaveOpen(false);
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
    };

    try {
      if (isNew) {
        const created = await createCheckpoint(gameId, body);
        navigate(`/games/${gameId}/editor/checkpoints/${created.id}`, {
          replace: true,
        });
      } else if (checkpointId) {
        await updateCheckpoint(gameId, checkpointId, body);
        setSavedMessage('Punkt został zapisany.');
        setBaseline(currentSnapshot);
      }
    } catch (err) {
      if (err instanceof HttpError && (err.code === 'lobby_active' || err.code === 'game_archived')) {
        setLocked(true);
        setArchived(err.code === 'game_archived');
        setSaveError(err.message);
      } else if (err instanceof HttpError && err.details?.length) {
        setSaveError(err.details.map((d) => d.message).join(' '));
      } else {
        setSaveError(
          err instanceof Error ? err.message : 'Nie udało się zapisać punktu.',
        );
      }
    } finally {
      setSaving(false);
      setSaveOpen(false);
    }
  }

  async function handleDelete() {
    if (!gameId || isNew || !checkpointId) {
      return;
    }
    setDeleting(true);
    setSaveError(null);
    try {
      await deleteCheckpoint(gameId, checkpointId);
      setDeleteOpen(false);
      navigate(`/games/${gameId}/editor`);
    } catch (err) {
      setSaveError(
        err instanceof HttpError ? err.message : 'Nie udało się usunąć punktu.',
      );
      if (err instanceof HttpError && (err.code === 'lobby_active' || err.code === 'game_archived')) { setLocked(true); setArchived(err.code === 'game_archived'); }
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
        <Button asChild variant="secondary">
          <Link to={`/games/${gameId}/editor`}>Wróć do kreatora</Link>
        </Button>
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
      {locked ? <Alert>{archived ? 'Treść tego punktu jest zachowana dla historii rozgrywki i nie może być zmieniona.' : 'Gra ma aktywne lobby — edycja punktu jest zablokowana.'} <Link to={`/games/${gameId}/editor`}>Wróć do kreatora, aby utworzyć kopię gry.</Link></Alert> : null}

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
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Zapisywanie…' : 'Zapisz punkt'}
                </Button>
                {!isNew ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={deleting}
                    onClick={() => { setSaveError(null); setDeleteOpen(true); }}
                  >
                    Usuń punkt
                  </Button>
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
        <CheckpointTasksPanel key={checkpointId} checkpointId={checkpointId} onEditingChange={setTaskEditorOpen} />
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
        onConfirm={() => void handleSave()}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Usunąć ten punkt?"
        description="Zadania punktu znikną razem z nim."
        confirmLabel="Usuń punkt"
        busy={deleting}
        error={saveError}
        onConfirm={() => void handleDelete()}
      />
      <UnsavedChangesDialog dirty={(dirty || taskEditorOpen) && !saving && !deleting} />
    </div>
  );
}
