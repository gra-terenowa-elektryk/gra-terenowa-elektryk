const DB_NAME = 'gra-terenowa-photos';
const STORE = 'pending-photos';
async function database(): Promise<IDBDatabase> {
  if (!globalThis.indexedDB)
    throw new Error(
      'Ta przeglądarka nie pozwala zapisać zdjęcia offline. Użyj standardowego trybu przeglądania.',
    );
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error('Nie udało się otworzyć magazynu zdjęć.'));
  });
}
async function transaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(request.result);
    };
    tx.onerror = () => {
      db.close();
      reject(
        new Error(
          'Nie udało się zapisać zdjęcia. Sprawdź wolne miejsce w przeglądarce.',
        ),
      );
    };
    tx.onabort = tx.onerror;
  });
}
export async function clearPhotos(): Promise<void> {
  await transaction('readwrite', (store) => store.clear());
}
export async function persistPhoto(
  clientSubmissionId: string,
  sourceUri: string,
): Promise<string> {
  const response = await fetch(sourceUri);
  if (!response.ok) throw new Error('Nie udało się odczytać zdjęcia.');
  const blob = await response.blob();
  if (blob.size > 8 * 1024 * 1024)
    throw new Error('Zdjęcie jest za duże (maksymalnie 8 MB).');
  await transaction('readwrite', (store) =>
    store.put(blob, clientSubmissionId),
  );
  return `idb-photo:${clientSubmissionId}`;
}
export async function loadPhotoBlob(uri: string): Promise<Blob> {
  if (!uri.startsWith('idb-photo:')) return (await fetch(uri)).blob();
  const blob = await transaction('readonly', (store) =>
    store.get(uri.slice('idb-photo:'.length)),
  );
  if (!(blob instanceof Blob))
    throw new Error(
      'Brak zapisanego zdjęcia. Wróć do zadania i dodaj je ponownie.',
    );
  return blob;
}
