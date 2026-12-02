import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLogger } from '../logging/logger';
import type { OutboxEntry } from './types';

const log = createLogger('outbox');

const OUTBOX_KEY = 'outbox_entries';

export async function loadOutbox(): Promise<OutboxEntry[]> {
  const raw = await AsyncStorage.getItem(OUTBOX_KEY);
  if (!raw) {
    return [];
  }
  return JSON.parse(raw) as OutboxEntry[];
}

export async function saveOutbox(entries: OutboxEntry[]): Promise<void> {
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(entries));
}

export async function appendOutbox(entry: OutboxEntry): Promise<void> {
  const list = await loadOutbox();
  if (
    list.some((e) => e.clientSubmissionId === entry.clientSubmissionId)
  ) {
    log.debug('append_deduped', {
      clientSubmissionId: entry.clientSubmissionId,
      kind: entry.kind,
    });
    return;
  }
  list.push(entry);
  await saveOutbox(list);
  log.info('append', {
    kind: entry.kind,
    clientSubmissionId: entry.clientSubmissionId,
    checkpointId: entry.checkpointId,
    taskId: entry.taskId,
    status: entry.status,
  });
}

export async function updateOutboxEntry(
  clientSubmissionId: string,
  patch: Partial<OutboxEntry>,
): Promise<void> {
  const list = await loadOutbox();
  const prev = list.find((e) => e.clientSubmissionId === clientSubmissionId);
  const next = list.map((e) =>
    e.clientSubmissionId === clientSubmissionId ? { ...e, ...patch } : e,
  );
  await saveOutbox(next);
  if (prev && patch.status) {
    log.info('status_change', {
      clientSubmissionId,
      kind: prev.kind,
      from: prev.status,
      to: patch.status,
    });
  } else if (Object.keys(patch).length) {
    log.debug('entry_patch', { clientSubmissionId, keys: Object.keys(patch) });
  }
}

export function hasPendingOutbox(entries: OutboxEntry[]): boolean {
  return entries.some((e) => e.status === 'pending' || e.status === 'uploading');
}