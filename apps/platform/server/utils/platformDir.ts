// Where this platform keeps its files: pipeline.json beside the compose file,
// and data/ for the database and secrets.

import { accessSync, constants, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * /app in the image, the folder you started the platform from otherwise.
 *
 * Read from the environment at request time, not from runtimeConfig — a
 * runtimeConfig default is baked in at build time and would ignore whatever
 * the compose file sets.
 */
export function platformDir(): string {
  return resolve(process.env["LEGAL_BLOCKS_DIR"] || ".");
}

/** The data folder, created on first use. Where the database and session secret live. */
export function dataDir(): string {
  const data = join(platformDir(), "data");
  try {
    mkdirSync(data, { recursive: true });
    accessSync(data, constants.W_OK);
  } catch {
    throw unwritable(data);
  }
  return data;
}

/**
 * 503 rather than an unhandled 500: it is somebody's to fix, and the message
 * says how. An unhandled error would reach people as "something went wrong".
 */
export function unwritable(data: string) {
  return createError({
    statusCode: 503,
    statusMessage:
      `this platform's data directory (${data}) is not writable. ` +
      `Check its ownership and permissions (the cause is usually a read-only mount, SELinux, or NFS).`,
  });
}
