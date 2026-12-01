import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  acceptSubmission,
  listPendingPhotoSubmissions,
  rejectSubmission,
  uploadImageUrl,
  type SubmissionAdmin,
} from '../api/submissions';
import { HttpError } from '../api/client';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { connectAdminLobbySocket } from '../realtime/socket';
import styles from './PhotoQueuePage.module.css';

export function PhotoQueuePage() {
  const { gameId, lobbyId } = useParams();
  const [rows, setRows] = useState<SubmissionAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pointsById, setPointsById] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!lobbyId) {
      return;
    }
    setLoading(true);
    setListError(null);
    try {
      setRows(await listPendingPhotoSubmissions(lobbyId));
    } catch (err) {
      setListError(
        err instanceof HttpError
          ? err.message
          : 'Nie udało się wczytać kolejki.',
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [lobbyId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!lobbyId) {
      return;
    }
    return connectAdminLobbySocket(lobbyId, (envelope) => {
      if (
        envelope.event === 'submission.created' ||
        envelope.event === 'submission.reviewed'
      ) {
        void load();
      }
    });
  }, [lobbyId, load]);

  async function handleAccept(row: SubmissionAdmin) {
    setBusyId(row.id);
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[row.id];
      return next;
    });
    try {
      const raw = pointsById[row.id];
      const points = raw !== undefined && raw !== '' ? Number.parseInt(raw, 10) : undefined;
      await acceptSubmission(row.id, {
        points_awarded: points,
      });
      setRows((current) => current.filter((r) => r.id !== row.id));
    } catch (err) {
      const message = err instanceof HttpError ? err.message : 'Akceptacja nie powiodła się.';
      if (err instanceof HttpError && err.code === 'submission_not_pending') {
        await load();
      }
      setRowErrors((prev) => ({ ...prev, [row.id]: message }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(row: SubmissionAdmin) {
    setBusyId(row.id);
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[row.id];
      return next;
    });
    try {
      await rejectSubmission(row.id);
      setRows((current) => current.filter((r) => r.id !== row.id));
    } catch (err) {
      const message = err instanceof HttpError ? err.message : 'Odrzucenie nie powiodło się.';
      if (err instanceof HttpError && err.code === 'submission_not_pending') {
        await load();
      }
      setRowErrors((prev) => ({ ...prev, [row.id]: message }));
    } finally {
      setBusyId(null);
    }
  }

  if (!gameId || !lobbyId) {
    return <p className={styles.muted}>Brak identyfikatora lobby.</p>;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Kolejka zdjęć</h1>
        <Link
          to={`/games/${gameId}/lobbies/${lobbyId}`}
          className={styles.backLink}
        >
          ← Lobby
        </Link>
      </header>

      {listError ? (
        <p className={styles.error} role="alert">
          {listError}
        </p>
      ) : null}

      {loading ? (
        <p className={styles.muted}>Wczytywanie…</p>
      ) : rows.length === 0 ? (
        <p className={styles.muted}>Brak oczekujących zdjęć.</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((row) => (
            <li key={row.id} className={styles.row}>
              {row.photo_url ? (
                <img
                  className={styles.thumb}
                  src={uploadImageUrl(row.photo_url)}
                  alt={`Zdjęcie od ${row.team_name}`}
                  width={96}
                  height={96}
                />
              ) : null}
              <div className={styles.body}>
                <p className={styles.title}>
                  {row.team_name} · {row.checkpoint_name}
                </p>
                <p className={styles.muted}>{row.task_prompt}</p>
                <TextField
                  label="Punkty (puste = task_base)"
                  name={`points-${row.id}`}
                  type="number"
                  min={0}
                  className={styles.pointsField}
                  value={pointsById[row.id] ?? ''}
                  onChange={(e) =>
                    setPointsById((prev) => ({
                      ...prev,
                      [row.id]: e.target.value,
                    }))
                  }
                />
                {rowErrors[row.id] ? (
                  <p className={styles.rowError} role="alert">
                    {rowErrors[row.id]}
                  </p>
                ) : null}
              </div>
              <div className={styles.actions}>
                <Button
                  type="button"
                  variant="primary"
                  disabled={busyId === row.id}
                  onClick={() => void handleAccept(row)}
                >
                  Akceptuj
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busyId === row.id}
                  onClick={() => void handleReject(row)}
                >
                  Odrzuć
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}