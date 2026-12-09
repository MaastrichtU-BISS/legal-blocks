// The account a platform runs as when nobody signs in. Everything is owned by
// it then; with a login, currentUser (current-user.ts) answers instead.

import { setRole, usersByEmail, type Handle } from "@legal-blocks/db";

/**
 * Deliberately in a domain that can never receive mail: nothing should send
 * to it, and if a real person's address ended up here they would silently own
 * everything.
 */
export const OWNER_EMAIL = "owner@platform.invalid";

export const OWNER_ROLE = "admin";

/** The owner account's id, made on first use. */
export function owner(db: Handle): number {
  const [account] = usersByEmail(db, [OWNER_EMAIL]);
  if (!account) throw new Error("could not resolve the platform's owner account");

  // usersByEmail makes everyone an annotator, because that is what an address
  // typed into a task's annotator list is. This account is not one, and the
  // difference is recorded rather than inferred from the address: the
  // workspace decides what to show from the role.
  if (account.role !== OWNER_ROLE) setRole(db, account.id, OWNER_ROLE);
  return account.id;
}
