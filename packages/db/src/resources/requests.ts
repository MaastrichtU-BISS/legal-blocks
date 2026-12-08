// Kept requests: what somebody asked a block for, without what came back.
//
// A search can find thousands of cases, and the block after it reads them
// straight from the page. So the platform keeps only the question, and running
// it again gets whatever is current. See Port.keep in the manifest package.

import type { Handle } from "../db.js";

/**
 * Added to databases made before kept requests existed, as well as new ones:
 * the schema is otherwise applied only to an empty database.
 */
export const REQUESTS_TABLE = `
CREATE TABLE IF NOT EXISTS kept_requests (
    id         INTEGER PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    node_id    TEXT NOT NULL,
    name       TEXT NOT NULL DEFAULT '',
    request    TEXT NOT NULL,
    found      INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    run_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_kept_requests_user ON kept_requests (user_id, node_id);
`;

/** One row of a block's saved requests. */
export interface KeptRequest {
  id: number;
  user_id: number;
  node_id: string;
  name: string;
  request: unknown;
  /** How many results it found the last time it ran, if known. */
  found: number | null;
  created_at: string;
  run_at: string;
}

interface Row extends Omit<KeptRequest, "request"> {
  request: string;
}

const COLUMNS = "id, user_id, node_id, name, request, found, created_at, run_at";

/** One person's requests to one block, most recently run first. */
export function keptRequests(db: Handle, userId: number, nodeId: string): KeptRequest[] {
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM kept_requests WHERE user_id = ? AND node_id = ? ORDER BY run_at DESC, id DESC`)
    .all(userId, nodeId) as Row[];
  return rows.map(parsed);
}

export function keptRequest(db: Handle, id: number): KeptRequest | undefined {
  const row = db.prepare(`SELECT ${COLUMNS} FROM kept_requests WHERE id = ?`).get(id) as Row | undefined;
  return row && parsed(row);
}

/**
 * Stores a request and returns its id. Asking the same thing again moves the
 * one already kept to the top rather than listing it twice.
 */
export function keepRequest(
  db: Handle,
  userId: number,
  nodeId: string,
  request: unknown,
  opts: { name?: string; found?: number } = {},
): number {
  if (request === undefined) throw new Error("there is no request to keep");
  const text = JSON.stringify(request);
  const same = db
    .prepare(`SELECT id FROM kept_requests WHERE user_id = ? AND node_id = ? AND request = ?`)
    .get(userId, nodeId, text) as { id: number } | undefined;
  if (same) {
    requestRan(db, same.id, opts.found);
    return same.id;
  }
  const res = db
    .prepare(`INSERT INTO kept_requests (user_id, node_id, name, request, found) VALUES (?, ?, ?, ?, ?)`)
    .run(userId, nodeId, opts.name?.trim() ?? "", text, opts.found ?? null);
  return Number(res.lastInsertRowid);
}

/** Records that a kept request ran again, and what it found this time. */
export function requestRan(db: Handle, id: number, found?: number): void {
  db.prepare(`UPDATE kept_requests SET run_at = datetime('now'), found = coalesce(?, found) WHERE id = ?`).run(
    found ?? null,
    id,
  );
}

export function renameRequest(db: Handle, id: number, name: string): void {
  db.prepare(`UPDATE kept_requests SET name = ? WHERE id = ?`).run(name.trim(), id);
}

export function removeRequest(db: Handle, id: number): void {
  db.prepare(`DELETE FROM kept_requests WHERE id = ?`).run(id);
}

function parsed(row: Row): KeptRequest {
  return { ...row, request: JSON.parse(row.request) as unknown };
}
