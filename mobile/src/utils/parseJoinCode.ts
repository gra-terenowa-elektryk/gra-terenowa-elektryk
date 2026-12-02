export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const JOIN_CODE_RE = new RegExp(`^[${JOIN_CODE_ALPHABET}]{6}$`);
const JOIN_CODE_IN_TEXT_RE = new RegExp(
  `(?:^|[^A-Z0-9])([${JOIN_CODE_ALPHABET}]{6})(?=$|[^A-Z0-9])`,
);

export function isJoinCode(value: string): boolean {
  return JOIN_CODE_RE.test(value);
}

export function parseJoinCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (isJoinCode(trimmed.toUpperCase())) {
    return trimmed.toUpperCase();
  }

  try {
    const url = new URL(trimmed);
    const fromQuery =
      url.searchParams.get('join_code') ?? url.searchParams.get('code');
    if (fromQuery) {
      const code = fromQuery.trim().toUpperCase();
      if (isJoinCode(code)) {
        return code;
      }
    }
    const parts = url.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) {
      const code = last.trim().toUpperCase();
      if (isJoinCode(code)) {
        return code;
      }
    }
  } catch {
    /* nie URL */
  }

  const match = trimmed.toUpperCase().match(JOIN_CODE_IN_TEXT_RE);
  return match ? match[1] : null;
}
