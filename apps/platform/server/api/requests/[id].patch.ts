import { keptRequest, renameRequest, requestRan } from "@legal-blocks/db";

/** Renames a kept request, or records that it ran again and what it found. */
export default defineEventHandler(async (event) => {
  const kept = requireOwnRequest(event);
  const body = await readBody<{ name?: string; ran?: boolean; found?: number }>(event);
  const db = requireDb(event);
  if (typeof body.name === "string") renameRequest(db, kept.id, body.name);
  if (body.ran) requestRan(db, kept.id, typeof body.found === "number" ? body.found : undefined);
  return keptRequest(db, kept.id);
});
