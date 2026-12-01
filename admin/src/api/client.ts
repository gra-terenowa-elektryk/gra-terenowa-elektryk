import type { ApiError } from './types';

const API_PREFIX = '/api/v1';

function adminToken(): string {
  return import.meta.env.VITE_ADMIN_TOKEN ?? 'dev';
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiError['error']['details'];

  constructor(status: number, body: ApiError) {
    super(body.error.message);
    this.status = status;
    this.code = body.error.code;
    this.details = body.error.details;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${adminToken()}`);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_PREFIX}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let body: ApiError;
    try {
      body = (await response.json()) as ApiError;
    } catch {
      body = {
        error: {
          code: 'unknown',
          message: response.statusText || 'Żądanie nie powiodło się',
        },
      };
    }
    throw new HttpError(response.status, body);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}