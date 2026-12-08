import { usersByEmail } from "@legal-blocks/db";

/**
 * Adds a made-up person to act as, in test mode only: a class can be shown
 * with a few students before anybody has an account. Their address is under
 * .test, a name reserved for exactly this, so it can never reach anyone.
 */
export default defineEventHandler(async (event) => {
  if (!inTestMode()) throw fail(event, 403, "people join by signing up here");
  const { name } = await readBody<{ name?: string }>(event);
  const clean = (name ?? "").trim();
  if (!clean) throw fail(event, 400, "give the person a name");
  const db = requireDb(event);
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person";
  const [person] = usersByEmail(db, [`${slug}@simulated.test`]);
  db.prepare(`UPDATE users SET name = ? WHERE id = ?`).run(clean, person!.id);
  return { ...person!, name: clean };
});
