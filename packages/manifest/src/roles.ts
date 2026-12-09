// Who may use a module. The workspace reads this to decide what to show;
// the platform's routes decide what can be reached.

import type { Manifest } from "./manifest.js";

/**
 * Whether somebody in `role` may use this module.
 *
 * Ranked rather than matched exactly, so a manifest asking for `editor` does
 * not have to also list `admin` — and so adding a role between them later is a
 * change in one place.
 */
export function allowsRole(m: Manifest, role: string): boolean {
  return !m.requiredRole || roleAtLeast(role, m.requiredRole);
}

/** Whether `role` carries at least the rights of `minimum`. Unknown roles rank lowest. */
export function roleAtLeast(role: string, minimum: string): boolean {
  const rank: Record<string, number> = { annotator: 0, editor: 1, admin: 2 };
  return (rank[role] ?? 0) >= (rank[minimum] ?? 0);
}
