/**
 * AdminAccess
 *
 * Bramka tokena ADMIN_TOKEN: formularz logowania lub render dzieci po autoryzacji.
 * Nasłuchuje zdarzenia admin-auth-changed (wylogowanie z PanelLayout).
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { getAdminToken, setAdminToken } from '@/api/auth';
import { APP_NAME } from '@/lib/branding';
import { DuoButton } from './DuoButton';
import { TextField } from './TextField';

export function AdminAccess({ children }: { children: ReactNode }) {
  const [authorized, setAuthorized] = useState(Boolean(getAdminToken()));
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const update = () => setAuthorized(Boolean(getAdminToken()));
    window.addEventListener('admin-auth-changed', update);
    return () => window.removeEventListener('admin-auth-changed', update);
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const response = await fetch('/api/v1/games?per_page=1', {
      headers: { Authorization: `Bearer ${value.trim()}` },
      signal: AbortSignal.timeout(20000),
      cache: 'no-store',
    }).catch(() => null);
    setBusy(false);
    if (response?.ok) {
      setAdminToken(value);
      setValue('');
    } else {
      setError(response?.status === 401 ? 'Niepoprawny token organizatora.' : 'Nie udało się połączyć z API. Sprawdź połączenie i spróbuj ponownie.');
    }
  }

  if (authorized) return children;
  return <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-6 p-6">
    <p className="m-0 text-sm font-semibold uppercase tracking-widest text-forest-muted">{APP_NAME} · panel organizatora</p>
    <h1>Dobre przygotowanie. Udana gra.</h1>
    <p className="m-0 text-forest-muted">Przygotuj trasę, zaproś drużyny i śledź wyniki. Wpisz token otrzymany od administratora wydarzenia.</p>
    <form className="flex flex-col gap-6 rounded-2xl border border-oat-line bg-oat-raised p-6" onSubmit={(event) => void login(event)}>
      <TextField label="Token organizatora" name="admin-token" type="password" value={value} onChange={(event) => setValue(event.target.value)} required autoComplete="off" spellCheck={false} error={error || undefined} />
      <DuoButton type="submit" variant="primary" disabled={busy || !value.trim()}>{busy ? 'Sprawdzanie…' : 'Otwórz panel'}</DuoButton>
      <p className="m-0 text-sm text-forest-muted">Dostęp wygasa po odświeżeniu strony. Token pozostaje wyłącznie w pamięci tej karty.</p>
    </form>
  </main>;
}
