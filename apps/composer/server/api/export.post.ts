import { buildExport, exportFilename } from "@legal-blocks/export";
import { forExport, notReady, parsePipeline, type Pipeline } from "@legal-blocks/manifest";
import { registry } from "../../../../layers/base/server-registry";

/**
 * Checks a design and builds the platform zip.
 *
 * A design is blocks where they were dropped plus the links drawn between
 * them. First what the composer shows before exporting (notReady, the same
 * words), then the design as the platform reads it (forExport: a pipeline in
 * the order its links run, no layout), which parsePipeline validates once more.
 */
export default defineEventHandler(async (event) => {
  const body = (await readBody(event)) as Pipeline;
  if (!body || !Array.isArray(body.nodes) || !body.nodes.length) {
    throw createError({ statusCode: 400, statusMessage: "the design has no blocks" });
  }

  // The composer shows this list before letting anyone export; a hand-made
  // request gets the same answer rather than a platform that cannot run.
  const missing = notReady(body, registry);
  if (missing.length) {
    throw createError({ statusCode: 400, statusMessage: missing.join(" ") });
  }

  let pipeline;
  try {
    pipeline = parsePipeline(forExport(body, registry), registry);
  } catch (e) {
    throw createError({
      statusCode: 400,
      statusMessage: e instanceof Error ? e.message : String(e),
    });
  }

  const zip = buildExport({ pipeline, registry, ...images() });

  setResponseHeader(event, "content-type", "application/zip");
  setResponseHeader(
    event,
    "content-disposition",
    `attachment; filename="${exportFilename(pipeline.name)}"`,
  );
  return zip;
});
