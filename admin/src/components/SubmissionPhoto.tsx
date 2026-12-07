/**
 * SubmissionPhoto
 *
 * Pobiera zdjęcie zgłoszenia z API (blob) i wyświetla podgląd z ponowieniem przy błędzie.
 */
import { useEffect, useState } from 'react';
import { apiRequest } from '@/api/client';
import { DuoButton } from './DuoButton';

export function SubmissionPhoto({ path, teamName }: { path: string; teamName: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;
    const controller = new AbortController();
    const load = async () => {
      try {
        if (!/^\/api\/v1\/uploads\/[a-f\d-]+$/i.test(path)) throw new Error('Niepoprawny adres zdjęcia');
        const response = await apiRequest(path.slice('/api/v1'.length), { signal: controller.signal });
        const blob = await response.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setError(false);
      } catch {
        if (!cancelled) setError(true);
      }
    };
    void load();
    return () => { cancelled = true; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, retry]);
  if (error) return <div><p role="alert">Nie udało się wczytać zdjęcia.</p><DuoButton variant="secondary" onClick={() => setRetry(value => value + 1)}>Ponów pobieranie zdjęcia</DuoButton></div>;
  if (!url) return <p role="status">Wczytywanie zdjęcia…</p>;
  return <a href={url} target="_blank" rel="noreferrer" aria-label={`Powiększ zdjęcie drużyny ${teamName}`}><img className="h-40 w-48 max-w-full rounded-lg object-contain" src={url} alt={`Zdjęcie od ${teamName}`} width={192} height={160} /></a>;
}
