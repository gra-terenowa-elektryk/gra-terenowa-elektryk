import AsyncStorage from '@react-native-async-storage/async-storage';
import { createOutboxStore } from './queue';
import type { OutboxEntry } from './types';
const store = createOutboxStore(AsyncStorage);
export const loadOutbox = store.load;
export const appendOutbox = store.append;
export const updateOutboxEntry = store.update;
export const recoverInterruptedUploads = store.recover;
export const clearOutbox = store.clear;
export function hasPendingOutbox(entries: OutboxEntry[]): boolean {
  return entries.some(
    (entry) => entry.status === 'pending' || entry.status === 'uploading',
  );
}
