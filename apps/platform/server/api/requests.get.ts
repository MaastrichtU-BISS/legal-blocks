import { keptRequests } from "@legal-blocks/db";

/** This person's requests to one block, most recently run first. */
export default defineEventHandler((event) => {
  const node = requireKeepingNode(event, getQuery(event).node);
  return keptRequests(requireDb(event), currentUser(event).id, node);
});
