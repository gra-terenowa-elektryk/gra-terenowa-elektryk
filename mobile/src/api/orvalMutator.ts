import { apiFetch } from './client';

const API_V1 = '/api/v1';

function toRelativePath(url: string): string {
  if (url.startsWith(API_V1)) {
    return url.slice(API_V1.length) || '/';
  }
  return url;
}

export type TeamInstanceOptions = RequestInit & {
  /** Token drużyny — przekazywany do apiFetch (poza generowanym OpenAPI). */
  token?: string;
};

export async function customInstance<T>(
  url: string,
  options?: TeamInstanceOptions,
): Promise<T> {
  return apiFetch<T>(toRelativePath(url), options);
}