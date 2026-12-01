import {
  acceptSubmissionApiV1SubmissionsSubmissionIdAcceptPost,
  listLobbySubmissionsApiV1LobbiesLobbyIdSubmissionsGet,
  rejectSubmissionApiV1SubmissionsSubmissionIdRejectPost,
} from './generated/endpoints';
import type {
  SubmissionAdminSchema,
  SubmissionListResponse,
  SubmissionReviewAccept,
  SubmissionReviewReject,
} from './model';
import { unwrapOrval } from './unwrapOrval';

export type SubmissionAdmin = SubmissionAdminSchema;

export async function listPendingPhotoSubmissions(
  lobbyId: string,
): Promise<SubmissionAdmin[]> {
  const res = unwrapOrval<SubmissionListResponse>(
    await listLobbySubmissionsApiV1LobbiesLobbyIdSubmissionsGet(lobbyId, {
      verification_status: 'pending',
      kind: 'task',
      per_page: 100,
    }),
  );
  return res.data.filter(
    (row) => row.task_type === 'photo_upload' && row.photo_url,
  );
}

export async function acceptSubmission(
  submissionId: string,
  body: SubmissionReviewAccept = {},
): Promise<SubmissionAdmin> {
  return unwrapOrval<SubmissionAdmin>(
    await acceptSubmissionApiV1SubmissionsSubmissionIdAcceptPost(
      submissionId,
      body,
    ),
  );
}

export async function rejectSubmission(
  submissionId: string,
  reviewNote = '',
): Promise<SubmissionAdmin> {
  const body: SubmissionReviewReject = { review_note: reviewNote };
  return unwrapOrval<SubmissionAdmin>(
    await rejectSubmissionApiV1SubmissionsSubmissionIdRejectPost(
      submissionId,
      body,
    ),
  );
}

export function uploadImageUrl(photoUrl: string): string {
  const token = import.meta.env.VITE_ADMIN_TOKEN ?? 'dev';
  const separator = photoUrl.includes('?') ? '&' : '?';
  return `${photoUrl}${separator}admin_token=${encodeURIComponent(token)}`;
}