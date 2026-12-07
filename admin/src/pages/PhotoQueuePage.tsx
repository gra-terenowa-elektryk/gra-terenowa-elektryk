import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  acceptSubmission,
  listPendingPhotoSubmissions,
  rejectSubmission,
  type SubmissionAdmin,
} from '../api/submissions';
import { HttpError } from '../api/client';
import { DuoButton } from '../components/DuoButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextField } from '../components/TextField';
import { TextArea } from '../components/TextArea';
import { SubmissionPhoto } from '../components/SubmissionPhoto';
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
  const [acceptTarget, setAcceptTarget] = useState<SubmissionAdmin | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SubmissionAdmin | null>(null);
  const [reviewNote, setReviewNote] = useState('');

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
    } finally {
      setLoading(false);
    }
  }, [lobbyId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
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
    }, () => void load());
  }, [lobbyId, load]);

  function requestAccept(row: SubmissionAdmin) {
    if (busyId) return;
    const raw = pointsById[row.id]?.trim();
    const points = raw ? Number(raw) : undefined;
    if (points !== undefined && (!Number.isSafeInteger(points) || points < 0)) {
      setRowErrors(previous => ({ ...previous, [row.id]: 'Wpisz nieujemną całkowitą liczbę punktów.' }));
      return;
    }
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[row.id];
      return next;
    });
    setAcceptTarget(row);
  }

  async function handleAccept(row: SubmissionAdmin) {
    if (busyId) return;
    const raw = pointsById[row.id]?.trim();
    const points = raw ? Number(raw) : undefined;
    if (points !== undefined && (!Number.isSafeInteger(points) || points < 0)) {
      setRowErrors(previous => ({ ...previous, [row.id]: 'Wpisz nieujemną całkowitą liczbę punktów.' }));
      return;
    }
    setBusyId(row.id);
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[row.id];
      return next;
    });
    try {
      await acceptSubmission(row.id, {
        points_awarded: points,
      });
      setRows((current) => current.filter((r) => r.id !== row.id));
      setAcceptTarget(null);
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
      await rejectSubmission(row.id, reviewNote.trim());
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
          Obejrzyj zdjęcie w pełnym rozmiarze i oceń zadanie. Wynik drużyny zaktualizuje się po zapisaniu oceny.
        </p>
      </header>
      <DuoButton variant="secondary" disabled={loading} onClick={() => void load()}>Odśwież kolejkę</DuoButton>

      {listError ? <Alert variant="destructive">{listError}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Oczekujące</CardTitle>
          <CardDescription>Zdjęcia zadań do ręcznej oceny.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading && rows.length === 0 ? (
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
                    <SubmissionPhoto path={row.photo_url} teamName={row.team_name} />
                  ) : null}
                  <div className="flex min-w-48 flex-1 flex-col gap-2">
                    <p className="m-0 font-semibold">
                      {row.team_name} · {row.checkpoint_name}
                    </p>
                    <p className="m-0 text-sm text-forest-muted">
                      {row.task_prompt}
                    </p>
                    <TextField
                      label="Punkty (puste = domyślna wartość gry)"
                      name={`points-${row.id}`}
                      type="number"
                      min={0}
                      step={1}
                      value={pointsById[row.id] ?? ''}
                      onChange={(e) =>
                        setPointsById((prev) => ({
                          ...prev,
                          [row.id]: e.target.value,
                        }))
                      }
                    />
                    {rowErrors[row.id] ? (
                      <p className="m-0 text-sm text-forest" role="alert">
                        {rowErrors[row.id]}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <DuoButton
                      type="button"
                      variant="primary"
                      disabled={busyId !== null}
                      onClick={() => requestAccept(row)}
                    >
                      Akceptuj
                    </DuoButton>
                    <DuoButton
                      type="button"
                      variant="ghost"
                      disabled={busyId !== null}
                      onClick={() => { setReviewNote(''); setRejectTarget(row); }}
                    >
                      Odrzuć
                    </DuoButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={acceptTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAcceptTarget(null);
        }}
        title={acceptTarget ? `Zaakceptować zdjęcie drużyny ${acceptTarget.team_name}?` : 'Zaakceptować zdjęcie?'}
        description="Zdjęcie zniknie z kolejki, a drużyna dostanie punkty."
        confirmLabel="Akceptuj"
        tone="primary"
        busy={busyId !== null}
        error={acceptTarget ? rowErrors[acceptTarget.id] : null}
        onConfirm={() => {
          if (acceptTarget) void handleAccept(acceptTarget);
        }}
      />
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
        error={rejectTarget ? rowErrors[rejectTarget.id] : null}
        onConfirm={() => {
          if (rejectTarget) {
            void handleReject(rejectTarget);
          }
        }}
      >
        <TextArea label="Powód odrzucenia (opcjonalnie)" name="review-note" value={reviewNote} maxLength={2000} onChange={(event) => setReviewNote(event.target.value)} />
      </ConfirmDialog>
    </div>
  );
}
