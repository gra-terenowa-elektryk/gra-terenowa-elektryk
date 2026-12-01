import { ApiError } from '../api/client';
import {
  fetchGamePack,
  postClue,
  postDiscover,
  postSkipTasks,
  postTaskPhotoSubmission,
  postTaskSubmission,
} from '../api/teams';
import { loadLocalScore, saveLocalScore } from '../game/localPlay';
import { saveGamePack } from '../storage/auth';
import { loadOutbox, saveOutbox, updateOutboxEntry } from './store';
import type { OutboxEntry } from './types';

export type FlushResult = {
  refreshedPack: boolean;
  errors: string[];
};

async function sendOne(token: string, entry: OutboxEntry): Promise<void> {
  switch (entry.kind) {
    case 'discovery':
      await postDiscover(token, entry.checkpointId, {
        client_submission_id: entry.clientSubmissionId,
        captured_at: entry.capturedAt,
        client_lat: entry.clientLat,
        client_lng: entry.clientLng,
        place_name: entry.placeName,
      });
      return;
    case 'clue':
      if (!entry.clueIndex) {
        throw new Error('Brak indeksu podpowiedzi.');
      }
      await postClue(token, entry.checkpointId, {
        client_submission_id: entry.clientSubmissionId,
        captured_at: entry.capturedAt,
        clue_index: entry.clueIndex as 1 | 2 | 3,
      });
      return;
    case 'task':
      if (!entry.taskId) {
        throw new Error('Brak identyfikatora zadania.');
      }
      if (entry.photoUri) {
        const photoResult = await postTaskPhotoSubmission(
          token,
          entry.checkpointId,
          entry.taskId,
          {
            client_submission_id: entry.clientSubmissionId,
            captured_at: entry.capturedAt,
            client_lat: entry.clientLat,
            client_lng: entry.clientLng,
          },
          entry.photoUri,
          entry.photoMimeType ?? 'image/jpeg',
        );
        if (photoResult.data.points_awarded > 0) {
          const stored = (await loadLocalScore()) ?? 0;
          const next = Math.max(stored, photoResult.data.score);
          await saveLocalScore(next);
        }
        return;
      }
      const jsonResult = await postTaskSubmission(
        token,
        entry.checkpointId,
        entry.taskId,
        {
          client_submission_id: entry.clientSubmissionId,
          captured_at: entry.capturedAt,
          client_lat: entry.clientLat,
          client_lng: entry.clientLng,
          answer_text: entry.answerText ?? null,
          selected_option_ids: entry.selectedOptionIds ?? null,
          matches: entry.matches ?? null,
        },
      );
      if (jsonResult.data.points_awarded > 0) {
        const stored = (await loadLocalScore()) ?? 0;
        const next = Math.max(stored, jsonResult.data.score);
        await saveLocalScore(next);
      }
      return;
    case 'skip':
      await postSkipTasks(token, entry.checkpointId, {
        client_submission_id: entry.clientSubmissionId,
        captured_at: entry.capturedAt,
      });
      return;
  }
}

export async function flushOutbox(token: string): Promise<FlushResult> {
  const errors: string[] = [];
  let refreshedPack = false;
  let entries = await loadOutbox();
  const pending = entries
    .filter((e) => e.status === 'pending')
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));

  for (const entry of pending) {
    await updateOutboxEntry(entry.clientSubmissionId, { status: 'uploading' });
    try {
      await sendOne(token, entry);
      await updateOutboxEntry(entry.clientSubmissionId, { status: 'acked' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        try {
          const pack = await fetchGamePack(token);
          await saveGamePack(pack);
          refreshedPack = true;
          await updateOutboxEntry(entry.clientSubmissionId, { status: 'rejected' });
          errors.push(err.message);
        } catch (inner) {
          await updateOutboxEntry(entry.clientSubmissionId, { status: 'pending' });
          errors.push(
            inner instanceof ApiError ? inner.message : 'Błąd odświeżenia paczki.',
          );
        }
        break;
      }
      await updateOutboxEntry(entry.clientSubmissionId, { status: 'pending' });
      errors.push(err instanceof ApiError ? err.message : 'Błąd wysyłki skrzynki.');
      break;
    }
  }

  entries = await loadOutbox();
  await saveOutbox(entries);
  return { refreshedPack, errors };
}