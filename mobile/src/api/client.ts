import { createLogger } from '../logging/logger';

const log = createLogger('api');

export const API_PREFIX = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8000/api/v1'
).replace(/\/+$/, '');

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, body: ApiErrorBody) {
    super(
      body?.error?.message ??
        'Serwer zwrócił niepoprawną odpowiedź. Spróbuj ponownie.',
    );
    this.status = status;
    this.code = body?.error?.code ?? 'unknown';
  }
}

const FETCH_TIMEOUT_MS = 12_000;

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { token?: string | null },
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.token) {
    headers.set('Authorization', `Bearer ${init.token}`);
  }
  if (
    init?.body &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const method = init?.method ?? 'GET';
  const hasToken = Boolean(init?.token);
  const started = Date.now();
  log.debug('request_start', { method, path, hasToken });

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    init?.body instanceof FormData ? 60_000 : FETCH_TIMEOUT_MS,
  );
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeout);
    const aborted =
      err instanceof Error &&
      (err.name === 'AbortError' || err.message.includes('aborted'));
    if (aborted) {
      log.warn('request_timeout', {
        method,
        path,
        durationMs: Date.now() - started,
      });
      throw new ApiError(0, {
        error: {
          code: 'timeout',
          message: 'Brak odpowiedzi serwera — sprawdź sieć lub adres API.',
        },
      });
    }
    const errName = err instanceof Error ? err.name : 'unknown';
    const errMsg = err instanceof Error ? err.message : String(err);
    log.warn('request_network_error', {
      method,
      path,
      durationMs: Date.now() - started,
      errorName: errName,
      errorMessage: errMsg,
    });
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  const durationMs = Date.now() - started;
  if (response.ok) {
    log.debug('request_ok', {
      method,
      path,
      status: response.status,
      durationMs,
    });
  }

  if (!response.ok) {
    let body: ApiErrorBody;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = {
        error: {
          code: 'unknown',
          message: response.statusText || 'Żądanie nie powiodło się',
        },
      };
    }
    log.warn('request_error', {
      method,
      path,
      status: response.status,
      durationMs,
      code: body?.error?.code ?? 'unknown',
    });
    throw new ApiError(response.status, body);
  }

  if (response.status === 204) {
    log.debug('request_no_content', { method, path, durationMs });
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
