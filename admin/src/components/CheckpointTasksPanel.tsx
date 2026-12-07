import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  createCheckpointTask,
  deleteCheckpointTask,
  listCheckpointTasks,
  reorderCheckpointTasks,
  updateCheckpointTask,
} from '../api/tasks';
import { HttpError } from '../api/client';
import type { CheckpointTask } from '../api/types';
import { DuoButton } from './DuoButton';
import { ConfirmDialog } from './ConfirmDialog';
import { TextArea } from './TextArea';
import { TextField } from './TextField';
import {
  defaultTaskConfig,
  TASK_TYPE_OPTIONS,
  taskTypeLabel,
  type TaskType,
} from '../utils/taskTypes';
import {
  Card,
  CardContent,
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
import { FORK_EDIT_DESCRIPTION, FORK_EDIT_TITLE } from '@/lib/forkCopy';

type CheckpointTasksPanelProps = {
  checkpointId: string;
  hasPlayHistory?: boolean;
  gameArchived?: boolean;
  onForkNavigate?: (gameId: string, checkpointId: string) => void;
  onEditingChange?: (editing: boolean) => void;
};

function configSummary(task: CheckpointTask): string {
  const cfg = task.task_config;
  switch (task.task_type as TaskType) {
    case 'text_input': {
      const answers = cfg.accepted_answers as string[] | undefined;
      return `Poprawne: ${(answers ?? []).join(', ')}`;
    }
    case 'single_choice':
      return `Poprawna opcja: ${String(cfg.correct_option_id ?? '')}`;
    case 'multi_choice': {
      const ids = cfg.correct_option_ids as string[] | undefined;
      return `Poprawne: ${(ids ?? []).join(', ')}`;
    }
    case 'matching': {
      const pairs = cfg.pairs as Array<{ id: string }> | undefined;
      return `${pairs?.length ?? 0} par`;
    }
    case 'photo_upload':
      return cfg.requires_admin_approval ? 'Weryfikacja admina' : 'Auto-akceptacja';
    case 'gps_only':
      return cfg.auto_complete_on_enter ? 'Auto po wejściu w promień' : 'Ręczne zaliczenie GPS';
    default:
      return '';
  }
}

type OptionRow = { id: string; label: string };
type PairRow = { id: string; left: string; right: string };

export function CheckpointTasksPanel({
  checkpointId,
  hasPlayHistory = false,
  gameArchived = false,
  onForkNavigate,
  onEditingChange,
}: CheckpointTasksPanelProps) {
  const [tasks, setTasks] = useState<CheckpointTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [taskType, setTaskType] = useState<TaskType>('text_input');
  const [prompt, setPrompt] = useState('');
  const [answersText, setAnswersText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [trim, setTrim] = useState(true);
  const [options, setOptions] = useState<OptionRow[]>([]);
  const [correctSingle, setCorrectSingle] = useState('');
  const [correctMulti, setCorrectMulti] = useState<string[]>([]);
  const [pairs, setPairs] = useState<PairRow[]>([]);
  const [photoApproval, setPhotoApproval] = useState(true);
  const [photoGallery, setPhotoGallery] = useState(true);
  const [photoHint, setPhotoHint] = useState('');
  const [gpsAuto, setGpsAuto] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [forkAction, setForkAction] = useState<'save' | 'delete' | 'reorder' | null>(null);
  const [pendingReorderIds, setPendingReorderIds] = useState<string[] | null>(null);
  const [mutating, setMutating] = useState(false);
  const locked = gameArchived;
  useEffect(() => { onEditingChange?.(editingId !== null); }, [editingId, onEditingChange]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listCheckpointTasks(checkpointId);
      setTasks(data);
    } catch (err) {
      setError(
        err instanceof HttpError
          ? err.message
          : 'Nie udało się wczytać zadań.',
      );
    } finally {
      setLoading(false);
    }
  }, [checkpointId]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetEditor(type: TaskType = 'text_input', keepPrompt = false) {
    setTaskType(type);
    if (!keepPrompt) setPrompt('');
    const cfg = defaultTaskConfig(type);
    if (type === 'text_input') {
      setAnswersText('');
      setCaseSensitive(false);
      setTrim(true);
    }
    if (type === 'single_choice' || type === 'multi_choice') {
      setOptions(cfg.options as OptionRow[]);
      setCorrectSingle('a');
      setCorrectMulti(['a']);
    }
    if (type === 'matching') {
      setPairs(cfg.pairs as PairRow[]);
    }
    if (type === 'photo_upload') {
      setPhotoApproval(true);
      setPhotoGallery(true);
      setPhotoHint('');
    }
    if (type === 'gps_only') {
      setGpsAuto(true);
    }
  }

  function openNew() {
    setError(null);
    setEditingId('new');
    resetEditor();
  }

  function openEdit(task: CheckpointTask) {
    setError(null);
    setEditingId(task.id);
    setPrompt(task.prompt);
    const type = task.task_type as TaskType;
    setTaskType(type);
    const cfg = task.task_config;
    if (type === 'text_input') {
      setAnswersText(((cfg.accepted_answers as string[]) ?? []).join('\n'));
      setCaseSensitive(Boolean(cfg.case_sensitive));
      setTrim(Boolean(cfg.trim));
    }
    if (type === 'single_choice') {
      setOptions((cfg.options as OptionRow[]) ?? []);
      setCorrectSingle(String(cfg.correct_option_id ?? ''));
    }
    if (type === 'multi_choice') {
      setOptions((cfg.options as OptionRow[]) ?? []);
      setCorrectMulti((cfg.correct_option_ids as string[]) ?? []);
    }
    if (type === 'matching') {
      setPairs((cfg.pairs as PairRow[]) ?? []);
    }
    if (type === 'photo_upload') {
      setPhotoApproval(Boolean(cfg.requires_admin_approval));
      setPhotoGallery(Boolean(cfg.allow_gallery));
      setPhotoHint(String(cfg.hint ?? ''));
    }
    if (type === 'gps_only') {
      setGpsAuto(Boolean(cfg.auto_complete_on_enter));
    }
  }

  function buildConfig(): Record<string, unknown> {
    switch (taskType) {
      case 'text_input':
        return {
          accepted_answers: answersText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean),
          case_sensitive: caseSensitive,
          trim,
        };
      case 'single_choice':
        return {
          options,
          correct_option_id: correctSingle,
        };
      case 'multi_choice':
        return {
          options,
          correct_option_ids: correctMulti,
          scoring: 'all_or_nothing',
        };
      case 'matching':
        return { pairs };
      case 'photo_upload':
        return {
          requires_admin_approval: photoApproval,
          allow_gallery: photoGallery,
          hint: photoHint,
        };
      case 'gps_only':
        return { auto_complete_on_enter: gpsAuto };
      default: {
        const _exhaustive: never = taskType;
        return _exhaustive;
      }
    }
  }

  function requestSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || mutating || locked) return;
    if (!prompt.trim()) { setError('Wpisz treść zadania.'); return; }
    if (taskType === 'text_input' && !answersText.trim()) { setError('Dodaj co najmniej jedną poprawną odpowiedź.'); return; }
    if ((taskType === 'single_choice' || taskType === 'multi_choice') && options.some(option => !option.label.trim())) { setError('Uzupełnij treść wszystkich opcji odpowiedzi.'); return; }
    if (taskType === 'multi_choice' && correctMulti.length === 0) { setError('Zaznacz co najmniej jedną poprawną odpowiedź.'); return; }
    if (taskType === 'matching' && pairs.some(pair => !pair.left.trim() || !pair.right.trim())) { setError('Uzupełnij obie strony każdej pary.'); return; }
    setError(null);
    setSaveOpen(true);
  }

  function proceedAfterSaveConfirm() {
    setSaveOpen(false);
    if (hasPlayHistory) {
      setForkAction('save');
      setForkOpen(true);
      return;
    }
    void handleSubmit(false);
  }

  async function handleSubmit(forkIfPlayed: boolean) {
    if (saving || mutating || locked) {
      setSaveOpen(false);
      setForkOpen(false);
      return;
    }
    setSaving(true);
    setError(null);
    const body = {
      prompt: prompt.trim(),
      task_type: taskType,
      task_config: buildConfig(),
      fork_if_played: forkIfPlayed,
    };
    try {
      if (editingId === 'new') {
        const created = await createCheckpointTask(checkpointId, body);
        if (created.forked) {
          onForkNavigate?.(created.gameId, created.checkpointId);
          return;
        }
      } else if (editingId) {
        const updated = await updateCheckpointTask(checkpointId, editingId, body);
        if (updated.forked) {
          onForkNavigate?.(updated.gameId, updated.checkpointId);
          return;
        }
      }
      setEditingId(null);
      await load();
    } catch (err) {
      setError(
        err instanceof HttpError ? [err.message, ...(err.details?.map(detail => detail.message) ?? [])].join(' ') : 'Nie udało się zapisać zadania.',
      );
    } finally {
      setSaving(false);
      setSaveOpen(false);
      setForkOpen(false);
      setForkAction(null);
    }
  }

  function proceedAfterDeleteConfirm() {
    if (!deleteId) return;
    if (hasPlayHistory) {
      setForkAction('delete');
      setForkOpen(true);
      return;
    }
    void handleDelete(deleteId, false);
  }

  async function handleDelete(taskId: string, forkIfPlayed: boolean) {
    if (mutating || saving || locked) return;
    setMutating(true);
    setError(null);
    try {
      const result = await deleteCheckpointTask(checkpointId, taskId, forkIfPlayed);
      setDeleteId(null);
      if (result.forked && 'gameId' in result) {
        onForkNavigate?.(result.gameId, result.checkpointId);
        return;
      }
      await load();
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się usunąć zadania.',
      );
    } finally {
      setMutating(false);
      setForkOpen(false);
      setForkAction(null);
    }
  }

  async function moveTask(index: number, direction: -1 | 1) {
    if (mutating || saving || locked) return;
    const target = index + direction;
    if (target < 0 || target >= tasks.length) {
      return;
    }
    const ids = tasks.map((t) => t.id);
    const next = [...ids];
    const swap = next[target];
    next[target] = next[index];
    next[index] = swap;
    if (hasPlayHistory) {
      setPendingReorderIds(next);
      setForkAction('reorder');
      setForkOpen(true);
      return;
    }
    await applyReorder(next, false);
  }

  async function applyReorder(next: string[], forkIfPlayed: boolean) {
    setMutating(true);
    try {
      const reordered = await reorderCheckpointTasks(checkpointId, next, forkIfPlayed);
      if (reordered.forked) {
        onForkNavigate?.(reordered.gameId, reordered.checkpointId);
        return;
      }
      setTasks(reordered.tasks);
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się zmienić kolejności.',
      );
    } finally {
      setMutating(false);
      setForkOpen(false);
      setForkAction(null);
      setPendingReorderIds(null);
    }
  }

  function confirmForkAction() {
    if (forkAction === 'save') {
      void handleSubmit(true);
      return;
    }
    if (forkAction === 'delete' && deleteId) {
      void handleDelete(deleteId, true);
      return;
    }
    if (forkAction === 'reorder' && pendingReorderIds) {
      void applyReorder(pendingReorderIds, true);
    }
  }

  function onTypeChange(type: TaskType) {
    resetEditor(type, true);
  }

  return (
    <Card aria-labelledby="tasks-heading">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle id="tasks-heading">Zadania punktu</CardTitle>
        <DuoButton type="button" variant="secondary" disabled={saving || mutating || locked} onClick={openNew}>
          Dodaj zadanie
        </DuoButton>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="m-0 border-l-2 border-tomato pl-3 text-sm text-forest" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? <p className="m-0 text-forest-muted">Wczytywanie zadań…</p> : null}

        {!loading && tasks.length === 0 && editingId === null ? (
          <p className="m-0 text-forest-muted">
            Brak zadań — dodaj co najmniej jedno przed publikacją.
          </p>
        ) : null}

        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {tasks.map((task, index) => (
            <li
              key={task.id}
              className="flex flex-wrap items-start gap-3 rounded-lg border border-oat-line bg-oat px-4 py-3"
            >
              <span className="font-mono text-forest-muted">{task.order}.</span>
              <div className="min-w-48 flex-1">
                <p className="m-0 font-medium">{task.prompt}</p>
                <p className="m-0 text-sm text-forest-muted">
                  {taskTypeLabel(task.task_type)} · {configSummary(task)}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                <DuoButton type="button" variant="ghost" disabled={saving || mutating || locked} onClick={() => openEdit(task)}>
                  Edytuj
                </DuoButton>
                <DuoButton
                  type="button"
                  variant="ghost"
                  disabled={index === 0 || saving || mutating || locked}
                  onClick={() => void moveTask(index, -1)}
                  aria-label="Przesuń w górę"
                >
                  ↑
                </DuoButton>
                <DuoButton
                  type="button"
                  variant="ghost"
                  disabled={index === tasks.length - 1 || saving || mutating || locked}
                  onClick={() => void moveTask(index, 1)}
                  aria-label="Przesuń w dół"
                >
                  ↓
                </DuoButton>
                <DuoButton
                  type="button"
                  variant="ghost"
                  onClick={() => { setError(null); setDeleteId(task.id); }}
                  disabled={saving || mutating || locked}
                >
                  Usuń
                </DuoButton>
              </div>
            </li>
          ))}
        </ol>

        {editingId !== null ? (
          <form className="flex flex-col gap-6 border-t border-oat-line pt-6" onSubmit={requestSubmit}>
            <fieldset disabled={saving || mutating || locked} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
            <h3 className="m-0 text-base font-semibold">
              {editingId === 'new' ? 'Nowe zadanie' : 'Edycja zadania'}
            </h3>
            <div className="flex flex-col gap-1">
              <Label htmlFor="task_type">Typ</Label>
              <Select
                value={taskType}
                onValueChange={(value) => onTypeChange(value as TaskType)}
              >
                <SelectTrigger id="task_type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <TextArea
              label="Treść pytania"
              name="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              required
            />

            {taskType === 'text_input' ? (
              <>
                <TextArea
                  label="Poprawne odpowiedzi (jedna na linię)"
                  name="accepted_answers"
                  value={answersText}
                  onChange={(e) => setAnswersText(e.target.value)}
                  rows={3}
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={caseSensitive}
                    onChange={(e) => setCaseSensitive(e.target.checked)}
                  />
                  Uwzględniaj wielkość liter
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={trim}
                    onChange={(e) => setTrim(e.target.checked)}
                  />
                  Obcinaj białe znaki (trim)
                </label>
              </>
            ) : null}

            {(taskType === 'single_choice' || taskType === 'multi_choice') &&
              options.map((opt, i) => (
                <div key={opt.id} className="flex flex-col gap-2 rounded-lg border border-oat-line p-4">
                  <TextField
                    label={`Odpowiedź ${i + 1}`}
                    name={`opt-label-${i}`}
                    value={opt.label}
                    onChange={(e) => {
                      const next = [...options];
                      next[i] = { ...next[i], label: e.target.value };
                      setOptions(next);
                    }}
                    required
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-sm"><input type={taskType === 'single_choice' ? 'radio' : 'checkbox'} name={taskType === 'single_choice' ? 'correct-answer' : `correct-${opt.id}`} checked={taskType === 'single_choice' ? correctSingle === opt.id : correctMulti.includes(opt.id)} onChange={(event) => { if (taskType === 'single_choice') setCorrectSingle(opt.id); else setCorrectMulti(current => event.target.checked ? [...current, opt.id] : current.filter(id => id !== opt.id)); }} />Poprawna odpowiedź</label>
                    <DuoButton variant="ghost" disabled={options.length <= 2} aria-label={`Usuń odpowiedź ${i + 1}`} onClick={() => { const remaining = options.filter(option => option.id !== opt.id); setOptions(remaining); setCorrectMulti(current => current.filter(id => id !== opt.id)); if (correctSingle === opt.id) setCorrectSingle(remaining[0].id); }}>Usuń odpowiedź</DuoButton>
                  </div>
                </div>
              ))}

            {taskType === 'single_choice' || taskType === 'multi_choice' ? <DuoButton variant="secondary" disabled={options.length >= 12} onClick={() => { const id = Array.from({ length: 12 }, (_, index) => `option-${index + 1}`).find(id => !options.some(option => option.id === id)); if (id) setOptions(current => [...current, { id, label: '' }]); }}>Dodaj odpowiedź ({options.length}/12)</DuoButton> : null}

            {taskType === 'matching'
              ? pairs.map((pair, i) => (
                  <div key={pair.id} className="grid gap-4 rounded-lg border border-oat-line p-4 sm:grid-cols-2">
                    <TextField
                      label={`Para ${i + 1}: hasło`}
                      name={`pair-left-${i}`}
                      value={pair.left}
                      required
                      onChange={(e) => {
                        const next = [...pairs];
                        next[i] = { ...next[i], left: e.target.value };
                        setPairs(next);
                      }}
                    />
                    <TextField
                      label={`Para ${i + 1}: dopasowanie`}
                      name={`pair-right-${i}`}
                      value={pair.right}
                      required
                      onChange={(e) => {
                        const next = [...pairs];
                        next[i] = { ...next[i], right: e.target.value };
                        setPairs(next);
                      }}
                    />
                    <DuoButton variant="ghost" disabled={pairs.length <= 2} aria-label={`Usuń parę ${i + 1}`} onClick={() => setPairs(current => current.filter(value => value.id !== pair.id))}>Usuń parę</DuoButton>
                  </div>
                ))
              : null}
            {taskType === 'matching' ? <DuoButton variant="secondary" disabled={pairs.length >= 8} onClick={() => { const id = Array.from({ length: 8 }, (_, index) => `pair-${index + 1}`).find(id => !pairs.some(pair => pair.id === id)); if (id) setPairs(current => [...current, { id, left: '', right: '' }]); }}>Dodaj parę ({pairs.length}/8)</DuoButton> : null}

            {taskType === 'photo_upload' ? (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={photoApproval}
                    onChange={(e) => setPhotoApproval(e.target.checked)}
                  />
                  Wymaga akceptacji admina
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={photoGallery}
                    onChange={(e) => setPhotoGallery(e.target.checked)}
                  />
                  Zezwalaj na galerię
                </label>
                <TextField
                  label="Podpowiedź (hint)"
                  name="hint"
                  value={photoHint}
                  onChange={(e) => setPhotoHint(e.target.value)}
                />
              </>
            ) : null}

            {taskType === 'gps_only' ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={gpsAuto}
                  onChange={(e) => setGpsAuto(e.target.checked)}
                />
                Zalicz automatycznie po wejściu w promień
              </label>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <DuoButton type="submit" variant="secondary" disabled={saving}>
                {saving ? 'Zapisywanie…' : 'Zapisz zadanie'}
              </DuoButton>
              <DuoButton
                type="button"
                variant="ghost"
                onClick={() => setEditingId(null)}
              >
                Anuluj
              </DuoButton>
            </div>
            </fieldset>
          </form>
        ) : null}
      </CardContent>
      <ConfirmDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title="Zapisać zadanie?"
        description="Zadanie zostanie zapisane na tym punkcie."
        confirmLabel="Zapisz zadanie"
        tone="primary"
        busy={saving}
        error={error}
        onConfirm={proceedAfterSaveConfirm}
      />
      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteId(null);
          }
        }}
        title="Usunąć to zadanie?"
        description="Opublikowana gra nie pozwoli usunąć ostatniego zadania."
        confirmLabel="Usuń"
        busy={mutating}
        error={error}
        onConfirm={proceedAfterDeleteConfirm}
      />
      <ConfirmDialog
        open={forkOpen}
        onOpenChange={setForkOpen}
        title={FORK_EDIT_TITLE}
        description={FORK_EDIT_DESCRIPTION}
        confirmLabel="Kontynuuj w kopii"
        tone="primary"
        busy={saving || mutating}
        error={error}
        onConfirm={confirmForkAction}
      />
    </Card>
  );
}
