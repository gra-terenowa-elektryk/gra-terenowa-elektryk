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
  const [lat, setLat] = useState(DEFAULT_LAT);
  const [lng, setLng] = useState(DEFAULT_LNG);
  const [radiusM, setRadiusM] = useState(DEFAULT_RADIUS);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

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
      setLat(cp.lat);
      setLng(cp.lng);
      setRadiusM(cp.radius_m);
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

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!gameId) {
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
      lat,
      lng,
      radius_m: radiusM,
    };

    try {
      if (isNew) {
        const created = await createCheckpoint(gameId, body);
        navigate(`/games/${gameId}/editor/checkpoints/${created.id}`, {
          replace: true,
        });
      } else if (checkpointId) {
        await updateCheckpoint(gameId, checkpointId, body);
        await load();
      }
    } catch (err) {
      if (err instanceof HttpError && err.code === 'lobby_active') {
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
      navigate(`/games/${gameId}/editor`);
    } catch (err) {
      setSaveError(
        err instanceof HttpError ? err.message : 'Nie udało się usunąć punktu.',
      );
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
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

      <form
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        onSubmit={handleSave}
      >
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
                  <SelectTrigger id="confirm_by">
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
                  <SelectTrigger id="reveal_as">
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
                  value={String(lat)}
                  onChange={(e) =>
                    setLat(Number.parseFloat(e.target.value) || 0)
                  }
                />
                <TextField
                  label="Długość (lng)"
                  name="lng"
                  type="number"
                  step="any"
                  className="font-mono"
                  value={String(lng)}
                  onChange={(e) =>
                    setLng(Number.parseFloat(e.target.value) || 0)
                  }
                />
                <TextField
                  label="Promień (m)"
                  name="radius_m"
                  type="number"
                  min={1}
                  max={5000}
                  className="font-mono"
                  value={String(radiusM)}
                  onChange={(e) =>
                    setRadiusM(
                      Math.min(
                        5000,
                        Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                      ),
                    )
                  }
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
                    onClick={() => setDeleteOpen(true)}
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
              lat={lat}
              lng={lng}
              radiusM={radiusM}
              onPositionChange={(nextLat, nextLng) => {
                setLat(nextLat);
                setLng(nextLng);
              }}
            />
          </CardContent>
        </Card>
      </form>

      {!isNew && checkpointId ? (
        <CheckpointTasksPanel checkpointId={checkpointId} />
      ) : (
        <p className="m-0 text-forest-muted">
          Zadania dodasz po pierwszym zapisaniu punktu.
        </p>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Usunąć ten punkt?"
        description="Zadania punktu znikną razem z nim."
        confirmLabel="Usuń punkt"
        busy={deleting}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
