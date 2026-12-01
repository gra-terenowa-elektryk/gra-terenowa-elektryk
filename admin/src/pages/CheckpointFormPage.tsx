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
import { TextArea } from '../components/TextArea';
import { TextField } from '../components/TextField';
import { maskPreview } from '../utils/letterMask';
import styles from './CheckpointFormPage.module.css';

const DEFAULT_LAT = 52.2297;
const DEFAULT_LNG = 21.0122;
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
    if (!window.confirm('Usunąć ten punkt?')) {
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
    }
  }

  if (!gameId) {
    return <p className={styles.muted}>Brak identyfikatora gry.</p>;
  }

  if (loading) {
    return <p className={styles.muted}>Wczytywanie formularza punktu…</p>;
  }

  if (loadError) {
    return (
      <div className={styles.page}>
        <p className={styles.error} role="alert">
          {loadError}
        </p>
        <Link to={`/games/${gameId}/editor`}>
          <Button variant="secondary">Wróć do kreatora</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>{isNew ? 'Nowy punkt' : 'Formularz punktu'}</h1>
        <Link to={`/games/${gameId}/editor`} className={styles.backLink}>
          ← Kreator gry
        </Link>
      </header>

      <form className={styles.layout} onSubmit={handleSave}>
        <div className={styles.fields}>
          <TextField
            label="Nazwa miejsca"
            name="place_name"
            value={placeName}
            onChange={(e) => setPlaceName(e.target.value)}
            maxLength={160}
            required
            error={saveError ?? undefined}
          />
          <TextArea
            label="Wskazówka (clue)"
            name="clue_text"
            value={clueText}
            onChange={(e) => setClueText(e.target.value)}
            rows={4}
            required
          />
          <TextArea
            label="Notatka (story)"
            name="story_text"
            value={storyText}
            onChange={(e) => setStoryText(e.target.value)}
            rows={3}
          />
          <TextArea
            label="Treść podpowiedzi 3"
            name="extra_clue_text"
            value={extraClueText}
            onChange={(e) => setExtraClueText(e.target.value)}
            rows={2}
          />
          <TextField
            label="Maska liter (puste = policz z nazwy)"
            name="letter_mask"
            value={letterMask}
            onChange={(e) => setLetterMask(e.target.value)}
            maxLength={200}
          />
          <p className={styles.maskPreview}>
            Podgląd maski:{' '}
            <span className={styles.mono}>{previewMask || '—'}</span>
          </p>
          <div className={styles.fieldBlock}>
            <label className={styles.selectLabel} htmlFor="confirm_by">
              Potwierdzenie (confirm_by)
            </label>
            <select
              id="confirm_by"
              className={styles.select}
              value={confirmBy}
              onChange={(e) =>
                setConfirmBy(e.target.value as 'gps' | 'name' | 'either')
              }
            >
              <option value="gps">gps</option>
              <option value="name">name</option>
              <option value="either">either</option>
            </select>
          </div>
          <div className={styles.fieldBlock}>
            <label className={styles.selectLabel} htmlFor="reveal_as">
              Odsłonięcie (reveal_as)
            </label>
            <select
              id="reveal_as"
              className={styles.select}
              value={revealAs}
              onChange={(e) =>
                setRevealAs(e.target.value as 'route' | 'name')
              }
            >
              <option value="route">route</option>
              <option value="name">name</option>
            </select>
          </div>
          <div className={styles.coordsRow}>
            <TextField
              label="Szerokość (lat)"
              name="lat"
              type="number"
              step="any"
              className={styles.monoField}
              value={String(lat)}
              onChange={(e) => setLat(Number.parseFloat(e.target.value) || 0)}
            />
            <TextField
              label="Długość (lng)"
              name="lng"
              type="number"
              step="any"
              className={styles.monoField}
              value={String(lng)}
              onChange={(e) => setLng(Number.parseFloat(e.target.value) || 0)}
            />
            <TextField
              label="Promień (m)"
              name="radius_m"
              type="number"
              min={1}
              max={5000}
              className={styles.monoField}
              value={String(radiusM)}
              onChange={(e) =>
                setRadiusM(Math.min(5000, Math.max(1, Number.parseInt(e.target.value, 10) || 1)))
              }
            />
          </div>
          <div className={styles.actions}>
            <Button type="submit" variant="secondary" disabled={saving}>
              {saving ? 'Zapisywanie…' : 'Zapisz punkt'}
            </Button>
            {!isNew ? (
              <Button
                type="button"
                variant="destructive"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                Usuń punkt
              </Button>
            ) : null}
          </div>
        </div>
        <div className={styles.mapColumn}>
          <CheckpointMap
            lat={lat}
            lng={lng}
            radiusM={radiusM}
            onPositionChange={(nextLat, nextLng) => {
              setLat(nextLat);
              setLng(nextLng);
            }}
          />
        </div>
      </form>

      {!isNew && checkpointId ? (
        <CheckpointTasksPanel checkpointId={checkpointId} />
      ) : (
        <p className={styles.muted}>
          Zadania dodasz po pierwszym zapisaniu punktu.
        </p>
      )}
    </div>
  );
}