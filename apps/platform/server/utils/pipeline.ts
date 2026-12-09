// The design this platform runs, read once. It cannot change while the server
// runs: it is mounted read-only beside the platform.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePipeline, type Pipeline } from "@legal-blocks/manifest";
import { registry } from "../../../../layers/base/server-registry";
import { platformDir } from "./platformDir";

let cached: Pipeline | null = null;

/**
 * Validated on first read rather than trusted: the file is hand-editable and
 * arrives from outside the image, and a design naming a module that does not
 * exist should say so instead of failing later as an empty screen.
 */
export function usePipeline(): Pipeline {
  if (cached) return cached;

  const path = join(platformDir(), "pipeline.json");
  // 503s, because both are somebody's to fix and the message says how.
  if (!existsSync(path)) {
    throw createError({
      statusCode: 503,
      statusMessage:
        `this platform has no pipeline.json. It should sit next to docker-compose.yml ` +
        `in the folder you started the platform from (looked in ${platformDir()}).`,
    });
  }
  try {
    cached = parsePipeline(readFileSync(path, "utf8"), registry);
  } catch (e) {
    throw createError({
      statusCode: 503,
      statusMessage: `${path} is not a valid pipeline: ${e instanceof Error ? e.message : String(e)}`,
    });
  }
  return cached;
}
