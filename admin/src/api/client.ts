import type { ApiError } from './types';
import { getAdminToken, setAdminToken } from './auth';

const API_PREFIX = '/api/v1';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiError['error']['details'];

  constructor(status: number, body: ApiError) {
    super(body.error.message);
    this.name = 'HttpError';
    this.status = status;
    this.code = body.error.code;
    this.details = body.error.details;
  }
}

export async function apiRequest(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Niepoprawna ścieżka API.');
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${getAdminToken()}`);
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init?.signal?.aborted) controller.abort();
  init?.signal?.addEventListener('abort', abort, { once: true });
  const timeout = window.setTimeout(abort, 20000);
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, { ...init, headers, signal: controller.signal, cache: 'no-store' });
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new Error(controller.signal.aborted ? 'Serwer nie odpowiedział w ciągu 20 sekund. Spróbuj ponownie.' : 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.');
  } finally {
    window.clearTimeout(timeout);
    init?.signal?.removeEventListener('abort', abort);
  }

  if (!response.ok) {
    let body: ApiError;
    try {
      const parsed = (await response.json()) as ApiError;
      if (!parsed?.error || typeof parsed.error.message !== 'string' || typeof parsed.error.code !== 'string') throw new Error('Niepoprawna odpowiedź API');
      body = parsed;
    } catch {
      body = {
        error: {
          code: 'unknown',
          message: response.statusText || 'Żądanie nie powiodło się',
        },
      };
    }
    if (response.status === 401) setAdminToken('');
    throw new HttpError(response.status, body);
  }

  return response;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiRequest(path, init);

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
