import { keepRequest, keptRequest } from "@legal-blocks/db";

/** Keeps what was asked. The results are never sent here. */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ node?: string; request?: unknown; name?: string; found?: number }>(event);
  const node = requireKeepingNode(event, body.node);
  const db = requireDb(event);
  try {
    const id = keepRequest(db, currentUser(event).id, node, body.request, {
      name: body.name,
      found: typeof body.found === "number" ? body.found : undefined,
    });
    return keptRequest(db, id);
  } catch (e) {
    throw fail(event, 400, e instanceof Error ? e.message : String(e));
  }
});
