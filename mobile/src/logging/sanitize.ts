const REDACTED = '[redacted]';

const SENSITIVE_KEYS = new Set([
  'token',
  'access_token',
  'authorization',
  'password',
  'bearertoken',
]);

function keyIsSensitive(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase());
}

export function redactWsUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.searchParams.has('access_token')) {
      u.searchParams.set('access_token', REDACTED);
    }
    return u.toString();
  } catch {
    return url.replace(/access_token=[^&]+/i, `access_token=${REDACTED}`);
  }
}

export function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return '[max_depth]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    if (value.length > 200) {
      return `${value.slice(0, 200)}…(${value.length})`;
    }
    return value;
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (keyIsSensitive(key)) {
      out[key] = REDACTED;
    } else {
      out[key] = sanitize(val, depth + 1);
    }
  }
  return out;
}