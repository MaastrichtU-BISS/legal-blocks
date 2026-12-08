import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { buildRegistry, canConnect, keepsRequest, moduleIds } from "../src/index.js";
import { loadRegistry } from "../src/registry-fs.js";

// The real registry, so these tests break when a manifest does — which is the
// point of having the manifests be the catalogue.
const REGISTRY_DIR = fileURLToPath(new URL("../../../registry", import.meta.url));

describe("the registry", () => {
  it("loads every module manifest in the repository", async () => {
    const reg = await loadRegistry(REGISTRY_DIR);
    for (const want of ["vue-legal-docs-import", "legal-annotation-kit", "vue-iaa-metrics"]) {
      expect(reg.modules[want], `registry is missing ${want}`).toBeDefined();
    }
    expect(moduleIds(reg)).toEqual([...moduleIds(reg)].sort());
  });

  it("connects identical types and refuses unrelated ones", async () => {
    const reg = await loadRegistry(REGISTRY_DIR);
    expect(canConnect(reg, "corpus@1", "corpus@1")).toBe(true);
    expect(canConnect(reg, "corpus@1", "annotated-task@1")).toBe(false);
  });

  // Search results are cases; a corpus is documents to work on. Bridging them
  // means fetching each judgment, which is a step of its own — so this must
  // stay refused until the preprocessing module exists to do it.
  it("does not let search feed an annotation step directly", async () => {
    const reg = await loadRegistry(REGISTRY_DIR);
    expect(canConnect(reg, "document-set@1", "corpus@1")).toBe(false);
  });

  it("keeps a search as its request, and an import as its documents", async () => {
    const reg = await loadRegistry(REGISTRY_DIR);
    expect(keepsRequest(reg.modules["vue-legal-query-builder"])).toBe(true);
    expect(keepsRequest(reg.modules["vue-legal-docs-import"])).toBe(false);
  });
});
