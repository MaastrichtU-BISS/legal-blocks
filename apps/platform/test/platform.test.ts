import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open, user, type Handle } from "@legal-blocks/db";
import { OWNER_EMAIL, owner } from "../server/utils/owner";

let dir: string;
let db: Handle;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "legal-blocks-platform-"));
  db = open(join(dir, "platform.db"));
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("the owner account", () => {
  it("is one admin account, made on first use", () => {
    const id = owner(db);
    expect(typeof id).toBe("number");

    const account = user(db, id);
    expect(account?.email).toBe(OWNER_EMAIL);
    expect(account?.role).toBe("admin");

    // Idempotent: a second call returns the same row and keeps admin.
    const again = owner(db);
    expect(again).toBe(id);
    expect(user(db, again)?.role).toBe("admin");
  });
});
