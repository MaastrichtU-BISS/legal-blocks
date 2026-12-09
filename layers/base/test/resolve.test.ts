import { beforeEach, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { loadRegistry } from "../../../packages/manifest/src/registry-fs.js";
import type { Link, Pipeline, Registry } from "../app/types.js";
import { contextFor, produce } from "../app/runtime/resolve.js";

const REGISTRY_DIR = fileURLToPath(new URL("../../../registry", import.meta.url));

let registry: Registry;

beforeEach(async () => {
  registry = await loadRegistry(REGISTRY_DIR);
});

function design(nodes: [id: string, module: string][], links?: Link[]): Pipeline {
  return { version: 1, name: "p", nodes: nodes.map(([id, module]) => ({ id, module, label: id })), links };
}

function env(pipeline: Pipeline) {
  return { pipeline, registry, annotator: 1, refresh: () => {} };
}

describe("produce", () => {
  it("returns a block's output", async () => {
    const out = await produce(env(design([["import", "vue-legal-docs-import"]])), "import", "corpus");
    expect(out).toEqual({ kind: "documents", documents: [] });
  });

  it("throws for an unknown node", async () => {
    await expect(produce(env(design([])), "nope", "corpus")).rejects.toThrow(/unknown node/);
  });

  it("throws for an unknown module", async () => {
    await expect(produce(env(design([["x", "does-not-exist"]])), "x", "corpus")).rejects.toThrow(/unknown module/);
  });
});

describe("an input, read along its link", () => {
  it("reads what the linked search found", async () => {
    const p = design(
      [["view", "vue-legal-docs-visualizer"], ["search", "vue-legal-query-builder"]],
      [{ from: "search", to: "view" }],
    );
    const value = await contextFor(env(p), "view").input("documents");
    expect(value).toMatchObject({ kind: "results", nodes: [], edges: [] });
  });

  // The order blocks are written in says nothing about where data comes from.
  it("ignores a block placed before it but not linked", async () => {
    const p = design(
      [["search", "vue-legal-query-builder"], ["view", "vue-legal-docs-visualizer"]],
      [],
    );
    await expect(contextFor(env(p), "view").input("documents")).rejects.toThrow(/nothing linked/);
  });

  it("refuses a link whose source produces nothing it reads", async () => {
    const p = design(
      [["import", "legal-annotation-kit"], ["view", "vue-legal-docs-visualizer"]],
      [{ from: "import", to: "view" }],
    );
    await expect(contextFor(env(p), "view").input("documents")).rejects.toThrow(/nothing linked/);
  });
});

describe("contextFor", () => {
  it("fills config defaults", () => {
    const ctx = contextFor(env(design([["search", "vue-legal-query-builder"]])), "search");
    expect(ctx.config.title).toBe("Find documents");
  });
});

describe("what arrives at a block", () => {
  it("is what the blocks linked into it put out", () => {
    const p = design(
      [["import", "vue-legal-docs-import"], ["annotate", "legal-annotation-kit"], ["get", "legal-blocks-get-annotations"]],
      [{ from: "annotate", to: "get" }],
    );
    const arriving = contextFor(env(p), "get").arriving;
    expect(arriving).toContain("annotated-task@1");
    expect(arriving).not.toContain("corpus@1");
  });
});
