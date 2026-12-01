/**
 * FastAPI zwraca DTO z OpenAPI. Typy Orval dodają warstwę status/data dla generatora —
 * w runtime body odpowiada schematom Pydantic (bez pola status).
 */
export function unwrapOrval<T>(value: unknown): T {
  return value as T;
}