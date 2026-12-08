// A platform without sign-in is for trying things out. Anyone using it can
// act as anyone, chosen from a list, so a teacher can show a class how a task
// moves from one person to the next without accounts. The page says so, and
// the composer recommends Sign-in before hosting it for real people.

import type { H3Event } from "h3";
import { user, type Account } from "@legal-blocks/db";
import { requiresLogin } from "@legal-blocks/manifest";

/** Who the page says it is acting as. Ignored whenever sign-in is on. */
export const ACTING_AS_COOKIE = "lb-acting-as";

export function inTestMode(): boolean {
  return !requiresLogin(usePipeline());
}

/** The person this request acts as in test mode, if the page chose one. */
export function actingAs(event: H3Event): Account | undefined {
  if (!inTestMode()) return undefined;
  const id = Number(getCookie(event, ACTING_AS_COOKIE));
  if (!Number.isInteger(id) || id <= 0) return undefined;
  const db = useDb();
  return db ? user(db, id) : undefined;
}
