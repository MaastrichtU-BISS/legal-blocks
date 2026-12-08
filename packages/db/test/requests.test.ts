import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import type { Handle } from "../src/index.js";
import { keepRequest, keptRequest, keptRequests, open, removeRequest, renameRequest, requestRan, usersByEmail } from "../src/index.js";

let dir: string;
let db: Handle;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "legal-blocks-requests-"));
  db = open(join(dir, "test.db"));
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("kept requests", () => {
  it("keeps what was asked, per person and per block, latest run first", () => {
    const [anna, ben] = usersByEmail(db, ["anna@example.org", "ben@example.org"]);
    const first = keepRequest(db, anna!.id, "search", { q: "privacy" }, { found: 12 });
    const second = keepRequest(db, anna!.id, "search", { q: "asylum" });
    keepRequest(db, ben!.id, "search", { q: "tax" });
    keepRequest(db, anna!.id, "other", { q: "x" });

    requestRan(db, first, 15);
    db.prepare(`UPDATE kept_requests SET run_at = datetime('now', '+1 minute') WHERE id = ?`).run(first);

    const mine = keptRequests(db, anna!.id, "search");
    expect(mine.map((r) => r.id)).toEqual([first, second]);
    expect(mine[0]).toMatchObject({ request: { q: "privacy" }, found: 15 });
    expect(keptRequests(db, ben!.id, "search")).toHaveLength(1);
  });

  it("keeps asking the same thing again as one request", () => {
    const [anna] = usersByEmail(db, ["anna@example.org"]);
    const first = keepRequest(db, anna!.id, "search", { q: "privacy" }, { found: 4 });
    const again = keepRequest(db, anna!.id, "search", { q: "privacy" }, { found: 5 });
    expect(again).toBe(first);
    expect(keptRequests(db, anna!.id, "search")).toMatchObject([{ id: first, found: 5 }]);
  });

  it("renames and removes one", () => {
    const [anna] = usersByEmail(db, ["anna@example.org"]);
    const id = keepRequest(db, anna!.id, "search", { q: "privacy" });
    renameRequest(db, id, "  Privacy cases  ");
    expect(keptRequest(db, id)?.name).toBe("Privacy cases");
    removeRequest(db, id);
    expect(keptRequest(db, id)).toBeUndefined();
  });

  // The schema only runs on an empty file, so a platform made before kept
  // requests existed must still get the table when it opens.
  it("adds the table to a database made before it existed", () => {
    db.close();
    const raw = new Database(join(dir, "test.db"));
    raw.exec("DROP TABLE kept_requests");
    raw.close();
    db = open(join(dir, "test.db"));
    const [anna] = usersByEmail(db, ["anna@example.org"]);
    expect(() => keepRequest(db, anna!.id, "search", {})).not.toThrow();
  });
});
