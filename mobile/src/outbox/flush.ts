import { ApiError } from '../api/client';
import { createLogger } from '../logging/logger';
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

const log = createLogger('outbox');

export type FlushResult = {
  refreshedPack: boolean;
  errors: string[];
};

async function sendOne(token: string, entry: OutboxEntry): Promise<void> {
  log.debug('send_one_start', {
    kind: entry.kind,
    clientSubmissionId: entry.clientSubmissionId,
    checkpointId: entry.checkpointId,
    hasPhoto: Boolean(entry.photoUri),
  });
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

  log.info('flush_start', { pendingCount: pending.length, totalEntries: entries.length });

  for (const entry of pending) {
    await updateOutboxEntry(entry.clientSubmissionId, { status: 'uploading' });
    try {
      await sendOne(token, entry);
      await updateOutboxEntry(entry.clientSubmissionId, { status: 'acked' });
      log.info('send_ok', {
        kind: entry.kind,
        clientSubmissionId: entry.clientSubmissionId,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        log.warn('send_conflict', {
          clientSubmissionId: entry.clientSubmissionId,
          code: err.code,
        });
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
          const innerMsg = inner instanceof ApiError ? inner.message : String(inner);
          log.error('refresh_pack_failed', { errorMessage: innerMsg });
        }
        break;
      }
      await updateOutboxEntry(entry.clientSubmissionId, { status: 'pending' });
      const msg = err instanceof ApiError ? err.message : 'Błąd wysyłki skrzynki.';
      errors.push(msg);
      log.error('send_failed', {
        kind: entry.kind,
        clientSubmissionId: entry.clientSubmissionId,
        errorMessage: msg,
        apiCode: err instanceof ApiError ? err.code : undefined,
        apiStatus: err instanceof ApiError ? err.status : undefined,
      });
      break;
    }
  }

  entries = await loadOutbox();
  await saveOutbox(entries);
  const result = { refreshedPack, errors };
  log.info('flush_done', result);
  return result;
}