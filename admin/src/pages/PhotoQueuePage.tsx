import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  acceptSubmission,
  listPendingPhotoSubmissions,
  rejectSubmission,
  uploadImageUrl,
  type SubmissionAdmin,
} from '../api/submissions';
import { HttpError } from '../api/client';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextField } from '../components/TextField';
import { connectAdminLobbySocket } from '../realtime/socket';
import { Alert } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function PhotoQueuePage() {
  const { gameId, lobbyId } = useParams();
  const [rows, setRows] = useState<SubmissionAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pointsById, setPointsById] = useState<Record<string, string>>({});
  const [rejectTarget, setRejectTarget] = useState<SubmissionAdmin | null>(null);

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
      const points =
        raw !== undefined && raw !== '' ? Number.parseInt(raw, 10) : undefined;
      await acceptSubmission(row.id, {
        points_awarded: points,
      });
      setRows((current) => current.filter((r) => r.id !== row.id));
    } catch (err) {
      const message =
        err instanceof HttpError ? err.message : 'Akceptacja nie powiodła się.';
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
      setRejectTarget(null);
    } catch (err) {
      const message =
        err instanceof HttpError ? err.message : 'Odrzucenie nie powiodło się.';
      if (err instanceof HttpError && err.code === 'submission_not_pending') {
        await load();
      }
      setRowErrors((prev) => ({ ...prev, [row.id]: message }));
    } finally {
      setBusyId(null);
    }
  }

  if (!gameId || !lobbyId) {
    return <p className="text-forest-muted">Brak identyfikatora lobby.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1>Kolejka zdjęć</h1>
        <p className="m-0 text-forest-muted">
          Akceptacja jest jedyną główną akcją. Odrzucenie wymaga potwierdzenia.
        </p>
      </header>

      {listError ? <Alert variant="destructive">{listError}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Oczekujące</CardTitle>
          <CardDescription>Zdjęcia zadań do ręcznej oceny.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="m-0 text-forest-muted">Wczytywanie…</p>
          ) : rows.length === 0 ? (
            <p className="m-0 text-forest-muted">Brak oczekujących zdjęć.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap gap-4 rounded-lg border border-oat-line bg-oat p-4"
                >
                  {row.photo_url ? (
                    <img
                      className="size-24 rounded-md object-cover"
                      src={uploadImageUrl(row.photo_url)}
                      alt={`Zdjęcie od ${row.team_name}`}
                      width={96}
                      height={96}
                    />
                  ) : null}
                  <div className="flex min-w-48 flex-1 flex-col gap-2">
                    <p className="m-0 font-semibold">
                      {row.team_name} · {row.checkpoint_name}
                    </p>
                    <p className="m-0 text-sm text-forest-muted">
                      {row.task_prompt}
                    </p>
                    <TextField
                      label="Punkty (puste = task_base)"
                      name={`points-${row.id}`}
                      type="number"
                      min={0}
                      value={pointsById[row.id] ?? ''}
                      onChange={(e) =>
                        setPointsById((prev) => ({
                          ...prev,
                          [row.id]: e.target.value,
                        }))
                      }
                    />
                    {rowErrors[row.id] ? (
                      <p className="m-0 text-sm text-tomato" role="alert">
                        {rowErrors[row.id]}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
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
                      variant="ghost"
                      disabled={busyId === row.id}
                      onClick={() => setRejectTarget(row)}
                    >
                      Odrzuć
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
          }
        }}
        title={
          rejectTarget
            ? `Odrzucić zdjęcie drużyny ${rejectTarget.team_name}?`
            : 'Odrzucić zdjęcie?'
        }
        description="Drużyna zobaczy odrzucenie przy synchronizacji skrzynki."
        confirmLabel="Odrzuć"
        busy={busyId !== null}
        onConfirm={() => {
          if (rejectTarget) {
            void handleReject(rejectTarget);
          }
        }}
      />
    </div>
  );
}
