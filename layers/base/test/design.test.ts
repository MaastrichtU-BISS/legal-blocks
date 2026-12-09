import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { loadRegistry } from "../../../packages/manifest/src/registry-fs.js";
import type { Link, Pipeline, Registry } from "../app/types.js";
import { readDesign, rerunLabel, storesDocuments } from "../app/workspace/design.js";
import { firstTab } from "../app/workspace/tabs/index.js";

const REGISTRY_DIR = fileURLToPath(new URL("../../../registry", import.meta.url));
let registry: Registry;
beforeAll(async () => {
  registry = await loadRegistry(REGISTRY_DIR);
});

const ids = (blocks: { node: { id: string } }[]) => blocks.map((b) => b.node.id);

function design(nodes: Record<string, string>, links: Link[] = []) {
  const pipeline: Pipeline = {
    version: 1,
    name: "p",
    nodes: Object.entries(nodes).map(([id, module]) => ({ id, module, label: id })),
    links,
  };
  return readDesign(pipeline, registry);
}

describe("what each block is for", () => {
  const everything = () =>
    design(
      {
        search: "vue-legal-query-builder",
        explore: "vue-legal-docs-visualizer",
        text: "legal-blocks-full-text",
        import: "vue-legal-docs-import",
        annotate: "legal-annotation-kit",
        get: "legal-blocks-get-annotations",
        train: "vue-legal-ml-builder",
      },
      [
        { from: "search", to: "explore" },
        { from: "search", to: "text" },
        { from: "text", to: "annotate" },
        { from: "import", to: "annotate" },
        { from: "annotate", to: "get" },
        { from: "get", to: "train" },
      ],
    );

  it("sorts every block into its part", () => {
    const d = everything();
    expect(ids(d.keepers)).toEqual(["search"]);
    expect(ids(d.sources)).toEqual(["import"]);
    expect(ids(d.taskModules)).toEqual(["annotate"]);
    expect(ids(d.trainingSources)).toEqual(["get"]);
    expect(ids(d.mlModules)).toEqual(["train"]);
    expect(ids(d.consumersOf("search"))).toEqual(["explore", "text"]);
  });

  it("opens Get full text with its search, not in Add documents", () => {
    expect(ids(everything().preparers)).toEqual([]);
  });

  it("never lists an adapter as something to do in a task", () => {
    expect(ids(everything().taskModules)).not.toContain("get");
  });

  it("offers Visualize only when something after the search shows results", () => {
    expect(rerunLabel(everything(), "search")).toBe("Visualize");
    const onlyText = design(
      { search: "vue-legal-query-builder", text: "legal-blocks-full-text" },
      [{ from: "search", to: "text" }],
    );
    expect(rerunLabel(onlyText, "search")).toBe("Run again");
  });
});

describe("the Documents tab", () => {
  it("is there when a search saves text", () => {
    const d = design(
      { search: "vue-legal-query-builder", text: "legal-blocks-full-text" },
      [{ from: "search", to: "text" }],
    );
    expect(storesDocuments(d)).toBe(true);
  });

  it("is not there for a search that is only explored", () => {
    const d = design(
      { search: "vue-legal-query-builder", explore: "vue-legal-docs-visualizer" },
      [{ from: "search", to: "explore" }],
    );
    expect(storesDocuments(d)).toBe(false);
  });
});

describe("the tab a workspace opens on", () => {
  it("is Tasks, then Models, then the first search", () => {
    expect(firstTab(design({ annotate: "legal-annotation-kit", train: "vue-legal-ml-builder" }))).toBe("tasks");
    expect(firstTab(design({ train: "vue-legal-ml-builder" }))).toBe("models");
    expect(firstTab(design({ s: "vue-legal-query-builder" }))).toBe("kept-s");
    expect(firstTab(design({ import: "vue-legal-docs-import" }))).toBe("datasets");
  });
});
