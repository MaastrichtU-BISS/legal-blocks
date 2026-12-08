import { removeRequest } from "@legal-blocks/db";

export default defineEventHandler((event) => {
  const kept = requireOwnRequest(event);
  removeRequest(requireDb(event), kept.id);
  return { removed: kept.id };
});
