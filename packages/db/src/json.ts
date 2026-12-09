/**
 * A JSON column read back, or `fallback` when it is empty or not JSON. Stored
 * values are written by this package, but an old row or a hand edit should
 * read as nothing rather than break a whole listing.
 */
export function parseJSON<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** A JSON column holding a list, or an empty list when it holds anything else. */
export function parseList<T>(raw: string | null | undefined): T[] {
  const parsed = parseJSON<unknown>(raw, []);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}
