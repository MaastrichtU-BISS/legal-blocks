// Who may keep a request, and which of them is whose.

import type { H3Event } from "h3";
import { keepsRequest } from "@legal-blocks/manifest";
import { keptRequest, type KeptRequest } from "@legal-blocks/db";
import { registry } from "../../../../layers/base/server-registry";

/** The node, if this platform has it and its block keeps requests. */
export function requireKeepingNode(event: H3Event, nodeId: unknown): string {
  const node = usePipeline().nodes.find((n) => n.id === nodeId);
  if (!node || !keepsRequest(registry.modules[node.module])) {
    throw fail(event, 400, `"${String(nodeId)}" is not a block of this platform that keeps requests`);
  }
  return node.id;
}

/** One of the current person's kept requests; anybody else's is not found. */
export function requireOwnRequest(event: H3Event): KeptRequest {
  const id = idParam(event, "id");
  const kept = keptRequest(requireDb(event), id);
  if (!kept || kept.user_id !== currentUser(event).id) throw fail(event, 404, "no such request");
  return kept;
}
