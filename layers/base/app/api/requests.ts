// Kept requests: what somebody asked a block for, never what came back.

import { json, post, remove } from "./http";

export interface KeptRequest {
  id: number;
  node_id: string;
  name: string;
  request: unknown;
  /** How many results it found the last time it ran, if known. */
  found: number | null;
  created_at: string;
  run_at: string;
}

export async function getKeptRequests(nodeId: string): Promise<KeptRequest[]> {
  return json(await fetch(`/api/requests?node=${encodeURIComponent(nodeId)}`), "loading saved searches");
}

export function keepRequest(nodeId: string, request: unknown, found?: number): Promise<KeptRequest> {
  return post("/api/requests", { node: nodeId, request, found }, "saving the search");
}

export async function requestRan(id: number, found?: number): Promise<KeptRequest> {
  return json(await patch(id, { ran: true, found }), "noting the search ran");
}

export async function renameRequest(id: number, name: string): Promise<KeptRequest> {
  return json(await patch(id, { name }), "renaming the search");
}

export function removeRequest(id: number): Promise<void> {
  return remove(`/api/requests/${id}`, "removing the search");
}

function patch(id: number, body: unknown): Promise<Response> {
  return fetch(`/api/requests/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
