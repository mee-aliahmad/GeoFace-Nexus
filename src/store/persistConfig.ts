import type { PersistOptions } from 'zustand/middleware';

/**
 * Bump this whenever a persisted store's shape changes or the seed data in
 * `src/data` is edited. Without it, the first page load writes the seed arrays
 * into localStorage and every later load prefers that copy — so changes to the
 * mock data never surface, and a changed type silently rehydrates stale objects.
 */
// v2: auth moved from mock credentials to the real API. Any client still
// holding a v1 blob has a fabricated user object and no JWT, so it must be
// discarded rather than rehydrated.
export const STORE_VERSION = 2;

/**
 * Standard persist options for a mock-data store. There is no migration path
 * for seed data, so a version bump discards the stored state and lets the store
 * fall back to its freshly seeded initial value.
 */
export function persistConfig<T>(name: string): PersistOptions<T> {
  return {
    name,
    version: STORE_VERSION,
    migrate: () => ({}) as T,
  };
}
