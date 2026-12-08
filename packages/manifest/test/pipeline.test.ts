import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import type { Registry } from "../src/index.js";
import { adaptersBetween, chainOrder, chainProblems, exportKind, forExport, notReady, order, parsePipeline, requiresLogin, serviceIds } from "../src/index.js";
import { loadRegistry } from "../src/registry-fs.js";

const REGISTRY_DIR = fileURLToPath(new URL("../../../registry", import.meta.url));

let reg: Registry;
beforeAll(async () => {
  reg = await loadRegistry(REGISTRY_DIR);
});

/** The flagship: documents in, annotate, measure agreement. */
const flagship = `{
  "version": 1,
  "name": "Annotate and measure",
  "nodes": [
    {"id": "docs", "module": "vue-legal-docs-import", "label": "Documents"},
    {"id": "annotate", "module": "legal-annotation-kit", "label": "Annotate",
     "config": {"labels": "Actor, Act", "annotators": 2, "annotation_level": "word"}},
    {"id": "metrics", "module": "vue-iaa-metrics", "label": "Metrics"}
  ]
}`;

/** A case-law explorer: search and view, nothing stored. */
const explorer = `{
  "version": 1,
  "name": "Case-law explorer",
  "kind": "pipeline",
  "nodes": [
    {"id": "search", "module": "vue-legal-query-builder", "label": "Search"},
    {"id": "explore", "module": "vue-legal-docs-visualizer", "label": "Explore"}
  ]
}`;

describe("a valid pipeline", () => {
  it("runs steps in the order they are written, and mounts only the services used", () => {
    const p = parsePipeline(flagship, reg);
    expect(order(p).join(",")).toBe("docs,annotate,metrics");
    expect(serviceIds(p, reg).join(",")).toBe("docs-import,lawnotation-iaa");
  });

  // A file written before the kind field existed must keep behaving as it did.
  it("defaults to a workspace when no kind is given", () => {
    expect(exportKind(parsePipeline(flagship, reg))).toBe("workspace");
  });

  it("asks nobody to sign in unless login is set", () => {
    expect(requiresLogin(parsePipeline(flagship, reg))).toBe(false);
    const p = parsePipeline({ ...JSON.parse(explorer), login: true }, reg);
    expect(requiresLogin(p)).toBe(true);
  });

  // There is always a database now. A design saved without one opens with
  // one, and its search still runs on the server, where the token lives.
  it("opens a design saved without a database as one with", () => {
    const p = parsePipeline(explorer, reg);
    expect(exportKind(p)).toBe("workspace");
    expect(serviceIds(p, reg)).toEqual(["legal-docs"]);
  });

  // In a workspace the annotate tool's documents come from the task somebody
  // opened, not from the tool listed before it. Nothing flows between them, so
  // an order that would be nonsense in a pipeline is fine here.
  it("accepts a workspace whose tools could not feed each other", () => {
    expect(() =>
      parsePipeline(
        `{"kind":"workspace","nodes":[
          {"id":"metrics","module":"vue-iaa-metrics"},
          {"id":"upload","module":"vue-legal-docs-import"},
          {"id":"annotate","module":"legal-annotation-kit"}]}`,
        reg,
      ),
    ).not.toThrow();
  });
});

describe("reading a pipeline written when this was a graph", () => {
  // An export's compose file invites upgrading by changing an image tag, so
  // old files meet new platforms. Back then the runtime laid steps out in
  // dependency order rather than array order — so a file whose nodes are in a
  // different order from its edges has to come back in the order it ran in,
  // not the order it was stored in.
  const legacy = `{
    "version": 1, "name": "Old", "kind": "pipeline",
    "nodes": [
      {"id": "explore", "module": "vue-legal-docs-visualizer"},
      {"id": "search", "module": "vue-legal-query-builder"}
    ],
    "edges": [
      {"from": {"node": "search", "port": "documents"}, "to": {"node": "explore", "port": "documents"}}
    ]
  }`;

  it("puts the steps in the order its edges implied", () => {
    expect(order(parsePipeline(legacy, reg)).join(",")).toBe("search,explore");
  });

  it("keeps no edges once read", () => {
    expect(parsePipeline(legacy, reg)).not.toHaveProperty("edges");
  });

  // Reordering happens before validation, so a legacy file that was valid as a
  // graph stays valid as a list rather than failing on the order it was
  // written in.
  it("accepts one that would not validate in its stored order", () => {
    expect(() => parsePipeline(legacy, reg)).not.toThrow();
  });
});

describe("validation", () => {
  const cases: Record<string, { json: string; wantError: string }> = {
    "unknown module": {
      json: `{"nodes":[{"id":"x","module":"does-not-exist"}]}`,
      wantError: "unknown module",
    },
    "duplicate node id": {
      json: `{"nodes":[
        {"id":"docs","module":"vue-legal-docs-import"},
        {"id":"docs","module":"vue-legal-docs-import"}]}`,
      wantError: "duplicate node id",
    },
    "unknown kind": {
      json: `{"kind":"sometimes","nodes":[{"id":"d","module":"vue-legal-docs-import"}]}`,
      wantError: "expected pipeline or workspace",
    },
    "a login that is not a boolean": {
      json: `{"login":"yes","nodes":[{"id":"d","module":"vue-legal-docs-import"}]}`,
      wantError: "login must be true or false",
    },
  };

  for (const [name, { json, wantError }] of Object.entries(cases)) {
    it(`rejects ${name}`, () => {
      expect(() => parsePipeline(json, reg)).toThrow(wantError);
    });
  }

});

describe("what a stored platform needs", () => {
  const workspace = (nodes: string[]) =>
    parsePipeline(
      JSON.stringify({
        version: 1,
        name: "W",
        kind: "workspace",
        nodes: nodes.map((module, i) => ({ id: `n${i}`, module })),
      }),
      reg,
    );

  it("is satisfied when every tool's input comes from another tool", () => {
    expect(notReady(parsePipeline(flagship, reg), reg)).toEqual([]);
  });

  it("names a tool with nothing to read and what would feed it", () => {
    expect(notReady(workspace(["legal-annotation-kit"]), reg)).toEqual([
      expect.stringMatching(/^Annotate needs documents, but nothing is connected to it\. Connect .*Import documents.* to it\.$/),
    ]);
  });

  it("does not count a tool passing its own input on as a source of it", () => {
    expect(notReady(workspace(["vue-legal-docs-visualizer"]), reg)).toHaveLength(1);
  });

  it("asks Publish to Zenodo for something trained, and for sign-in", () => {
    const signedIn = (nodes: string[]) => ({ ...workspace(nodes), login: true });
    expect(notReady(workspace(["vue-legal-docs-import", "vue-fair-publisher"]), reg)).toEqual([
      expect.stringMatching(/^Publish to Zenodo needs datasets or models to publish, but nothing is connected to it\. Connect Get annotations or Train models to it\.$/),
      "Publish to Zenodo acts as each person, so this platform needs Sign-in. Add Sign-in.",
    ]);
    expect(notReady(signedIn(["vue-legal-docs-import", "legal-blocks-get-annotations", "vue-legal-ml-builder", "vue-fair-publisher"]), reg)).toEqual([]);
    // A dataset alone can be published: Get annotations feeds it without Train models.
    expect(notReady(signedIn(["vue-legal-docs-import", "legal-blocks-get-annotations", "vue-fair-publisher"]), reg)).toEqual([]);
  });
});

describe("search to annotation", () => {
  it("goes through Get full text, never straight across", () => {
    const design = (modules: string[]) =>
      parsePipeline({ version: 1, name: "S", nodes: modules.map((module, i) => ({ id: `n${i}`, module })) }, reg);
    expect(notReady(design(["vue-legal-query-builder", "legal-blocks-full-text", "legal-annotation-kit"]), reg)).toEqual([]);
    expect(notReady(design(["vue-legal-query-builder", "legal-annotation-kit"]), reg)).toEqual([
      expect.stringMatching(/^Annotate needs documents, but nothing is connected to it/),
    ]);
  });

  it("lets a stored platform annotate judgments a search found", () => {
    const p = parsePipeline(
      JSON.stringify({
        version: 1,
        name: "S",
        kind: "workspace",
        nodes: [
          { id: "s", module: "vue-legal-query-builder" },
          { id: "t", module: "legal-blocks-full-text" },
          { id: "a", module: "legal-annotation-kit" },
        ],
      }),
      reg,
    );
    expect(notReady(p, reg)).toEqual([]);
  });
});

describe("a board arranged freely, checked at export", () => {
  type Mod = string;
  const board = (kind: "pipeline" | "workspace", modules: Mod[], links: [number, number][]) => ({
    version: 1,
    name: "B",
    kind,
    nodes: modules.map((module, i) => ({ id: `n${i}`, module, position: { x: i * 100, y: 0 } })),
    links: links.map(([a, b]) => ({ from: `n${a}`, to: `n${b}` })),
  });

  it("is ready when the links form one line, whatever order the blocks were placed in", () => {
    const p = board("pipeline", ["legal-annotation-kit", "vue-legal-docs-import", "vue-iaa-metrics"], [[1, 0], [0, 2]]);
    expect(chainProblems(p, reg)).toEqual([]);
    expect(chainOrder(p, reg)!.map((n) => n.module)).toEqual(["vue-legal-docs-import", "legal-annotation-kit", "vue-iaa-metrics"]);
  });

  it("exports the blocks and their arrows, without positions, always with a database", () => {
    const out = forExport(board("pipeline", ["legal-annotation-kit", "vue-legal-docs-import"], [[1, 0]]), reg);
    expect(out.nodes).toEqual([{ id: "n0", module: "legal-annotation-kit" }, { id: "n1", module: "vue-legal-docs-import" }]);
    expect(out.links).toEqual([{ from: "n1", to: "n0" }]);
    expect(out.kind).toBe("workspace");
    expect(() => parsePipeline(out, reg)).not.toThrow();
  });

  it("says why a link does not fit, and which adapter would make it", () => {
    expect(chainProblems(board("pipeline", ["vue-legal-query-builder", "legal-annotation-kit"], [[0, 1]]), reg)).toEqual([
      "Search documents cannot feed Annotate: it needs documents. Put Get full text in between.",
    ]);
    expect(chainProblems(board("pipeline", ["legal-annotation-kit", "vue-legal-docs-import"], [[0, 1]]), reg)).toContain(
      "Import documents starts a chain of its own, so nothing can feed it. Remove the connection from Annotate.",
    );
  });

  it("lets one tool read from several, even in a design saved without a database", () => {
    const modules = ["vue-legal-docs-import", "vue-legal-query-builder", "legal-blocks-full-text", "legal-annotation-kit"];
    const links: [number, number][] = [[0, 3], [1, 2], [2, 3]];
    expect(chainProblems(board("workspace", modules, links), reg)).toEqual([]);
    expect(chainProblems(board("pipeline", modules, links), reg)).toEqual([]);
  });

  it("lets a database platform keep tools apart, so long as each has what it needs", () => {
    expect(chainProblems(board("workspace", ["vue-legal-docs-import", "vue-legal-query-builder"], []), reg)).toEqual([]);
  });

  it("knows which adapters fit between two blocks", () => {
    const m = (id: string) => reg.modules[id];
    expect(adaptersBetween(reg, m("vue-legal-query-builder"), m("legal-annotation-kit")).map((a) => a.id)).toEqual(["legal-blocks-full-text"]);
    expect(adaptersBetween(reg, m("legal-annotation-kit"), m("vue-legal-ml-builder")).map((a) => a.id)).toEqual(["legal-blocks-get-annotations"]);
    expect(adaptersBetween(reg, m("vue-legal-docs-import"), m("vue-legal-ml-builder")).map((a) => a.id)).toEqual(["legal-blocks-get-annotations"]);
  });
});
