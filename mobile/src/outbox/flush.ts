import { ApiError } from '../api/client';
import {
  fetchGamePack,
  postClue,
  postDiscover,
  postSkipTasks,
  postTaskPhotoSubmission,
  postTaskSubmission,
} from '../api/teams';
import { saveGamePack } from '../storage/auth';
import { loadOutbox, updateOutboxEntry } from './store';
import type { OutboxEntry } from './types';
import { currentSessionEpoch } from '../storage/sessionEpoch';

export type FlushProcessedReply = {
  clientSubmissionId: string;
  kind: OutboxEntry['kind'];
  score: number;
  verification_status?: string;
  points_awarded?: number;
  story_unlocked?: boolean;
};

export type FlushResult = {
  refreshedPack: boolean;
  errors: string[];
  processed: FlushProcessedReply[];
};

type SubmissionReply = {
  score: number;
  verification_status?: string;
  points_awarded?: number;
  discovery_points?: number;
  story_unlocked?: boolean;
};

const softRejectKinds = new Set<OutboxEntry['kind']>(['task', 'discovery']);

function isSoftReject(
  kind: OutboxEntry['kind'],
  status: string | undefined,
): boolean {
  return status === 'rejected' && softRejectKinds.has(kind);
}

async function sendOne(
  token: string,
  entry: OutboxEntry,
): Promise<SubmissionReply> {
  const common = {
    client_submission_id: entry.clientSubmissionId,
    captured_at: entry.capturedAt,
    client_lat: entry.clientLat,
    client_lng: entry.clientLng,
  };
  switch (entry.kind) {
    case 'discovery':
      return (
        await postDiscover(token, entry.checkpointId, {
          ...common,
          place_name: entry.placeName,
        })
      ).data;
    case 'clue': {
      if (
        entry.clueIndex !== 1 &&
        entry.clueIndex !== 2 &&
        entry.clueIndex !== 3
      )
        throw new Error('Brak poprawnego indeksu podpowiedzi.');
      return (
        await postClue(token, entry.checkpointId, {
          ...common,
          clue_index: entry.clueIndex,
        })
      ).data;
    }
    case 'skip':
      return (await postSkipTasks(token, entry.checkpointId, common)).data;
    case 'task': {
      if (!entry.taskId) throw new Error('Brak identyfikatora zadania.');
      if (entry.photoUri)
        return (
          await postTaskPhotoSubmission(
            token,
            entry.checkpointId,
            entry.taskId,
            common,
            entry.photoUri,
            entry.photoMimeType ?? 'image/jpeg',
          )
        ).data;
      return (
        await postTaskSubmission(token, entry.checkpointId, entry.taskId, {
          ...common,
          answer_text: entry.answerText ?? null,
          selected_option_ids: entry.selectedOptionIds ?? null,
          matches: entry.matches ?? null,
        })
      ).data;
    }
    default: {
      const exhaustive: never = entry.kind;
      throw new Error(String(exhaustive));
    }
  }
}

let activeFlush: { token: string; promise: Promise<FlushResult> } | null = null;

async function performFlush(token: string): Promise<FlushResult> {
  const sessionEpoch = currentSessionEpoch();
  const assertSession = () => {
    if (sessionEpoch !== currentSessionEpoch())
      throw new Error('Sesja drużyny została zakończona.');
  };
  const result: FlushResult = { refreshedPack: false, errors: [], processed: [] };
  // Zachowaj kolejność dopisania: zegar telefonu może się cofnąć w terenie.
  const pending = (await loadOutbox()).filter(
    (entry) => entry.status === 'pending',
  );
  for (const entry of pending) {
    assertSession();
    await updateOutboxEntry(entry.clientSubmissionId, { status: 'uploading' });
    try {
      const reply = await sendOne(token, entry);
      assertSession();
      const rejected = reply.verification_status === 'rejected';
      const soft = isSoftReject(entry.kind, reply.verification_status);
      await updateOutboxEntry(entry.clientSubmissionId, {
        status: soft ? 'acked' : rejected ? 'rejected' : 'acked',
        verificationStatus: reply.verification_status,
        rejectionReason:
          rejected && !soft
            ? 'Serwer nie potwierdził tego działania. Spróbuj ponownie.'
            : undefined,
      });
      const points =
        reply.points_awarded ?? reply.discovery_points ?? undefined;
      result.processed.push({
        clientSubmissionId: entry.clientSubmissionId,
        kind: entry.kind,
        score: reply.score,
        verification_status: reply.verification_status,
        points_awarded: points,
        story_unlocked: reply.story_unlocked,
      });
      if (rejected) {
        if (soft) break;
        result.errors.push(
          'Serwer nie potwierdził działania. Wróć do wskazanego punktu i spróbuj ponownie.',
        );
        break;
      }
    } catch (error) {
      assertSession();
      const permanent =
        error instanceof ApiError &&
        [400, 409, 413, 415, 422].includes(error.status);
      await updateOutboxEntry(entry.clientSubmissionId, {
        status: permanent ? 'rejected' : 'pending',
        rejectionReason: permanent ? error.message : undefined,
      });
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      )
        throw error;
      result.errors.push(
        error instanceof Error
          ? error.message
          : 'Nie udało się wysłać skrzynki. Spróbuj ponownie.',
      );
      break;
    }
  }
  try {
    const pack = await fetchGamePack(token);
    assertSession();
    await saveGamePack(pack);
    result.refreshedPack = true;
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    )
      throw error;
    if (!result.errors.length)
      result.errors.push(
        'Działania zapisano. Odświeżenie wyniku wymaga połączenia z serwerem.',
      );
  }
  return result;
}

export function flushOutbox(token: string): Promise<FlushResult> {
  if (activeFlush?.token === token) return activeFlush.promise;
  const promise = performFlush(token).finally(() => {
    if (activeFlush?.promise === promise) activeFlush = null;
  });
  activeFlush = { token, promise };
  return promise;
}
