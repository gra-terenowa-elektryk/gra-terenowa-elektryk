import { apiFetch } from './client';
import type {
  SubmissionAdminSchema,
  SubmissionListResponse,
  SubmissionReviewAccept,
  SubmissionReviewReject,
} from './model';

export type SubmissionAdmin = SubmissionAdminSchema;

export async function listPendingPhotoSubmissions(
  lobbyId: string,
): Promise<SubmissionAdmin[]> {
  const res = await apiFetch<SubmissionListResponse>(
    `/lobbies/${lobbyId}/submissions?verification_status=pending&kind=task&per_page=100`,
  );
  return res.data.filter(
    (row) => row.task_type === 'photo_upload' && row.photo_url,
  );
}

export async function acceptSubmission(
  submissionId: string,
  body: SubmissionReviewAccept = {},
): Promise<SubmissionAdmin> {
  return apiFetch<SubmissionAdmin>(`/submissions/${submissionId}/accept`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function rejectSubmission(
  submissionId: string,
  reviewNote = '',
): Promise<SubmissionAdmin> {
  const body: SubmissionReviewReject = { review_note: reviewNote };
  return apiFetch<SubmissionAdmin>(`/submissions/${submissionId}/reject`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function uploadImageUrl(photoUrl: string): string {
  const token = import.meta.env.VITE_ADMIN_TOKEN ?? 'dev';
  const separator = photoUrl.includes('?') ? '&' : '?';
  return `${photoUrl}${separator}admin_token=${encodeURIComponent(token)}`;
}