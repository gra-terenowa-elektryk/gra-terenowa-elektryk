import type { OutboxEntry } from './types';

export type QueueStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

/** Serializuje read-modify-write: synchronizacja nie może zgubić nowego zadania. */
export function createOutboxStore(storage: QueueStorage) {
  const key = 'outbox_entries';
  let tail: Promise<unknown> = Promise.resolve();
  function exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const result = tail.then(operation, operation);
    tail = result.catch(() => undefined);
    return result;
  }
  async function read(): Promise<OutboxEntry[]> {
    const raw = await storage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed))
      throw new Error(
        'Niepoprawny zapis skrzynki. Dane pozostają na urządzeniu.',
      );
    return parsed as OutboxEntry[];
  }
  const write = (entries: OutboxEntry[]) =>
    storage.setItem(key, JSON.stringify(entries));
  return {
    clear: () => exclusive(() => write([])),
    load: () => exclusive(read),
    append: (entry: OutboxEntry) =>
      exclusive(async () => {
        const entries = await read();
        if (
          !entries.some(
            (item) => item.clientSubmissionId === entry.clientSubmissionId,
          )
        )
          await write([...entries, entry]);
      }),
    update: (id: string, patch: Partial<OutboxEntry>) =>
      exclusive(async () => {
        const entries = await read();
        await write(
          entries.map((entry) =>
            entry.clientSubmissionId === id ? { ...entry, ...patch } : entry,
          ),
        );
      }),
    recover: () =>
      exclusive(async () => {
        const entries = await read();
        if (entries.some((entry) => entry.status === 'uploading'))
          await write(
            entries.map((entry) =>
              entry.status === 'uploading'
                ? { ...entry, status: 'pending' }
                : entry,
            ),
          );
      }),
  };
}
