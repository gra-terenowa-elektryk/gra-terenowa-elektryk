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
  const rows: SubmissionAdmin[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = unwrapOrval<SubmissionListResponse>(
      await listLobbySubmissionsApiV1LobbiesLobbyIdSubmissionsGet(lobbyId, {
        verification_status: 'pending',
        kind: 'task',
        per_page: 100,
        page,
      }),
    );
    rows.push(...res.data);
    totalPages = res.meta.total_pages;
    page += 1;
  } while (page <= totalPages);
  return rows.filter(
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
