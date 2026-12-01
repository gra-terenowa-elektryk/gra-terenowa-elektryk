import { apiFetch } from './client';

export type SubmissionAdmin = {
  id: string;
  team_id: string;
  team_name: string;
  checkpoint_id: string;
  checkpoint_name: string;
  task_id: string | null;
  task_prompt: string | null;
  task_type: string | null;
  kind: string;
  verification_status: string;
  photo_url: string | null;
  photo_content_type: string | null;
  points_awarded: number;
  review_note: string;
  submitted_at: string;
  reviewed_at: string | null;
};

export type SubmissionListResponse = {
  data: SubmissionAdmin[];
  meta: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
};

export async function listPendingPhotoSubmissions(
  lobbyId: string,
): Promise<SubmissionAdmin[]> {
  const res = await apiFetch<SubmissionListResponse>(
    `/lobbies/${lobbyId}/submissions?verification_status=pending&kind=task&per_page=100`,
  );
  return res.data.filter((row) => row.task_type === 'photo_upload' && row.photo_url);
}

export async function acceptSubmission(
  submissionId: string,
  body: { points_awarded?: number; review_note?: string } = {},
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
  return apiFetch<SubmissionAdmin>(`/submissions/${submissionId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ review_note: reviewNote }),
  });
}

export function uploadImageUrl(photoUrl: string): string {
  const token = import.meta.env.VITE_ADMIN_TOKEN ?? 'dev';
  const separator = photoUrl.includes('?') ? '&' : '?';
  return `${photoUrl}${separator}admin_token=${encodeURIComponent(token)}`;
}