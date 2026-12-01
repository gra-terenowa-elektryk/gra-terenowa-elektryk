import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OutboxEntry } from './types';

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
    return;
  }
  list.push(entry);
  await saveOutbox(list);
}

export async function updateOutboxEntry(
  clientSubmissionId: string,
  patch: Partial<OutboxEntry>,
): Promise<void> {
  const list = await loadOutbox();
  const next = list.map((e) =>
    e.clientSubmissionId === clientSubmissionId ? { ...e, ...patch } : e,
  );
  await saveOutbox(next);
}

export function hasPendingOutbox(entries: OutboxEntry[]): boolean {
  return entries.some((e) => e.status === 'pending' || e.status === 'uploading');
}