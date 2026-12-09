// The platform's database, opened once. Reopening SQLite per request would
// throw away the connection's pragmas along with it.

import { join } from "node:path";
import { requiresLogin } from "@legal-blocks/manifest";
import { open, type Handle } from "@legal-blocks/db";
import { owner } from "./owner";
import { usePipeline } from "./pipeline";
import { dataDir, unwritable } from "./platformDir";

let cached: Handle | null = null;

/** Every platform has one, accounts included. */
export function useDb(): Handle {
  if (cached) return cached;
  const data = dataDir();
  try {
    cached = open(join(data, "platform.db"));
  } catch {
    throw unwritable(data);
  }

  // Settle the platform's own account now rather than on the first write.
  // Whether somebody is an admin decides what the workspace offers them, and
  // that is asked by a read — so an account that only became an admin once
  // something was saved would look like an annotator to the first visitor.
  // A platform with a login has no such account: its first admin is whoever
  // sets it up.
  if (!requiresLogin(usePipeline())) owner(cached);
  return cached;
}
