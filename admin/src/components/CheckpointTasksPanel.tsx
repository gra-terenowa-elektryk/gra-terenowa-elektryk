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
import { Button } from './Button';
import { TextArea } from './TextArea';
import { TextField } from './TextField';
import {
  defaultTaskConfig,
  TASK_TYPE_OPTIONS,
  taskTypeLabel,
  type TaskType,
} from '../utils/taskTypes';
import styles from './CheckpointTasksPanel.module.css';

type CheckpointTasksPanelProps = {
  checkpointId: string;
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

export function CheckpointTasksPanel({ checkpointId }: CheckpointTasksPanelProps) {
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

  function resetEditor(type: TaskType = 'text_input') {
    setTaskType(type);
    setPrompt('');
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
    setEditingId('new');
    resetEditor();
  }

  function openEdit(task: CheckpointTask) {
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const body = {
      prompt: prompt.trim(),
      task_type: taskType,
      task_config: buildConfig(),
    };
    try {
      if (editingId === 'new') {
        await createCheckpointTask(checkpointId, body);
      } else if (editingId) {
        await updateCheckpointTask(checkpointId, editingId, body);
      }
      setEditingId(null);
      await load();
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się zapisać zadania.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(taskId: string) {
    if (!window.confirm('Usunąć to zadanie?')) {
      return;
    }
    setError(null);
    try {
      await deleteCheckpointTask(checkpointId, taskId);
      await load();
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się usunąć zadania.',
      );
    }
  }

  async function moveTask(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= tasks.length) {
      return;
    }
    const ids = tasks.map((t) => t.id);
    const next = [...ids];
    const swap = next[target];
    next[target] = next[index];
    next[index] = swap;
    try {
      const reordered = await reorderCheckpointTasks(checkpointId, next);
      setTasks(reordered);
    } catch (err) {
      setError(
        err instanceof HttpError ? err.message : 'Nie udało się zmienić kolejności.',
      );
    }
  }

  function onTypeChange(type: TaskType) {
    setTaskType(type);
    resetEditor(type);
    setPrompt(prompt);
  }

  return (
    <section className={styles.panel} aria-labelledby="tasks-heading">
      <div className={styles.headerRow}>
        <h2 id="tasks-heading" className={styles.title}>
          Zadania punktu
        </h2>
        <Button type="button" variant="secondary" onClick={openNew}>
          Dodaj zadanie
        </Button>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {loading ? <p className={styles.muted}>Wczytywanie zadań…</p> : null}

      {!loading && tasks.length === 0 && editingId === null ? (
        <p className={styles.muted}>Brak zadań — dodaj co najmniej jedno przed publikacją.</p>
      ) : null}

      <ol className={styles.list}>
        {tasks.map((task, index) => (
          <li key={task.id} className={styles.row}>
            <span className={styles.order}>{task.order}.</span>
            <div className={styles.rowBody}>
              <p className={styles.prompt}>{task.prompt}</p>
              <p className={styles.meta}>
                {taskTypeLabel(task.task_type)} · {configSummary(task)}
              </p>
            </div>
            <div className={styles.rowActions}>
              <Button type="button" variant="ghost" onClick={() => openEdit(task)}>
                Edytuj
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={index === 0}
                onClick={() => void moveTask(index, -1)}
                aria-label="Przesuń w górę"
              >
                ↑
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={index === tasks.length - 1}
                onClick={() => void moveTask(index, 1)}
                aria-label="Przesuń w dół"
              >
                ↓
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void handleDelete(task.id)}
              >
                Usuń
              </Button>
            </div>
          </li>
        ))}
      </ol>

      {editingId !== null ? (
        <form className={styles.editor} onSubmit={handleSubmit}>
          <h3 className={styles.editorTitle}>
            {editingId === 'new' ? 'Nowe zadanie' : 'Edycja zadania'}
          </h3>
          <div className={styles.fieldBlock}>
            <label className={styles.label} htmlFor="task_type">
              Typ
            </label>
            <select
              id="task_type"
              className={styles.select}
              value={taskType}
              onChange={(e) => onTypeChange(e.target.value as TaskType)}
            >
              {TASK_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <TextArea
            label="Treść pytania (prompt)"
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
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                />
                Uwzględniaj wielkość liter
              </label>
              <label className={styles.check}>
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
              <div key={opt.id} className={styles.optionRow}>
                <TextField
                  label={`Id opcji ${i + 1}`}
                  name={`opt-id-${i}`}
                  value={opt.id}
                  onChange={(e) => {
                    const next = [...options];
                    next[i] = { ...next[i], id: e.target.value };
                    setOptions(next);
                  }}
                />
                <TextField
                  label={`Etykieta ${i + 1}`}
                  name={`opt-label-${i}`}
                  value={opt.label}
                  onChange={(e) => {
                    const next = [...options];
                    next[i] = { ...next[i], label: e.target.value };
                    setOptions(next);
                  }}
                />
              </div>
            ))}

          {taskType === 'single_choice' ? (
            <TextField
              label="Poprawne id opcji"
              name="correct_option_id"
              value={correctSingle}
              onChange={(e) => setCorrectSingle(e.target.value)}
            />
          ) : null}

          {taskType === 'multi_choice' ? (
            <TextField
              label="Poprawne id (po przecinku)"
              name="correct_option_ids"
              value={correctMulti.join(', ')}
              onChange={(e) =>
                setCorrectMulti(
                  e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                )
              }
            />
          ) : null}

          {taskType === 'matching'
            ? pairs.map((pair, i) => (
                <div key={pair.id} className={styles.optionRow}>
                  <TextField
                    label={`Para ${i + 1} id`}
                    name={`pair-id-${i}`}
                    value={pair.id}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[i] = { ...next[i], id: e.target.value };
                      setPairs(next);
                    }}
                  />
                  <TextField
                    label="Lewo"
                    name={`pair-left-${i}`}
                    value={pair.left}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[i] = { ...next[i], left: e.target.value };
                      setPairs(next);
                    }}
                  />
                  <TextField
                    label="Prawo"
                    name={`pair-right-${i}`}
                    value={pair.right}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[i] = { ...next[i], right: e.target.value };
                      setPairs(next);
                    }}
                  />
                </div>
              ))
            : null}

          {taskType === 'photo_upload' ? (
            <>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={photoApproval}
                  onChange={(e) => setPhotoApproval(e.target.checked)}
                />
                Wymaga akceptacji admina
              </label>
              <label className={styles.check}>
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
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={gpsAuto}
                onChange={(e) => setGpsAuto(e.target.checked)}
              />
              Zalicz automatycznie po wejściu w promień
            </label>
          ) : null}

          <div className={styles.editorActions}>
            <Button type="submit" variant="secondary" disabled={saving}>
              {saving ? 'Zapisywanie…' : 'Zapisz zadanie'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditingId(null)}
            >
              Anuluj
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}