import * as FileSystem from 'expo-file-system/legacy';
import { createLogger } from '../logging/logger';

const log = createLogger('storage');

const PHOTO_DIR = `${FileSystem.documentDirectory}pending-photos/`;

export async function clearPhotos(): Promise<void> {
  if (FileSystem.documentDirectory)
    await FileSystem.deleteAsync(PHOTO_DIR, { idempotent: true });
}

export async function loadPhotoBlob(uri: string): Promise<Blob> {
  return (await fetch(uri)).blob();
}

export async function ensurePhotoDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PHOTO_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true });
  }
}

export async function persistPhoto(
  clientSubmissionId: string,
  sourceUri: string,
): Promise<string> {
  await ensurePhotoDir();
  const dest = `${PHOTO_DIR}${clientSubmissionId}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  log.info('photo_persisted', {
    clientSubmissionId,
    dest,
    sourceUriLength: sourceUri.length,
  });
  return dest;
}
