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

  // Storing nothing does not mean running nothing: searching happens on the
  // server, because that is where the access token lives. An explorer has no
  // database and still has a backend.
  it("gives a pipeline that stores nothing a backend anyway", () => {
    const p = parsePipeline(explorer, reg);
    expect(exportKind(p)).toBe("pipeline");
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
    // Only in a pipeline. In a workspace the task a tool is opened against
    // supplies what it needs, so a tool that reads nothing before it is fine.
    "metrics before annotate": {
      json: `{"kind":"pipeline","nodes":[
        {"id":"docs","module":"vue-legal-docs-import"},
        {"id":"metrics","module":"vue-iaa-metrics"}]}`,
      wantError: "no adapter declared",
    },
    "a first step that needs input": {
      json: `{"kind":"pipeline","nodes":[{"id":"metrics","module":"vue-iaa-metrics"}]}`,
      wantError: "it is the first step",
    },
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

  // Refusing is only half of it: someone putting annotation after search has a
  // reasonable idea and is missing a piece, and the message has to say which.
  it("says what is missing when annotation follows search", () => {
    expect(() =>
      parsePipeline(
        `{"kind":"pipeline","nodes":[
          {"id":"search","module":"vue-legal-query-builder"},
          {"id":"annotate","module":"legal-annotation-kit"}]}`,
        reg,
      ),
    ).toThrow(/preprocessing/);
  });

  // The message has to name both ends. "Cannot connect" without saying which
  // step produces what leaves someone counting steps to find the join.
  it("names the step in front when the types do not meet", () => {
    expect(() =>
      parsePipeline(
        `{"kind":"pipeline","nodes":[
          {"id":"docs","module":"vue-legal-docs-import"},
          {"id":"metrics","module":"vue-iaa-metrics"}]}`,
        reg,
      ),
    ).toThrow(/step "metrics" needs annotated-task@1.*"docs".*corpus@1/s);
  });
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
    const chain = (modules: string[]) =>
      JSON.stringify({
        version: 1,
        name: "S",
        kind: "pipeline",
        nodes: modules.map((module, i) => ({ id: `n${i}`, module })),
      });
    expect(() =>
      parsePipeline(chain(["vue-legal-query-builder", "legal-blocks-full-text", "legal-annotation-kit"]), reg),
    ).not.toThrow();
    expect(() => parsePipeline(chain(["vue-legal-query-builder", "legal-annotation-kit"]), reg)).toThrow();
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

  it("exports the line in order, without the board's links or positions", () => {
    const out = forExport(board("pipeline", ["legal-annotation-kit", "vue-legal-docs-import"], [[1, 0]]), reg);
    expect(out.nodes).toEqual([{ id: "n1", module: "vue-legal-docs-import" }, { id: "n0", module: "legal-annotation-kit" }]);
    expect("links" in out).toBe(false);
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

  it("asks a pipeline for one line: no branches, nothing left unconnected", () => {
    const branched = board("pipeline", ["vue-legal-query-builder", "vue-legal-docs-visualizer", "legal-blocks-full-text"], [[0, 1], [0, 2]]);
    expect(chainProblems(branched, reg)).toEqual(["Search documents feeds more than one block, but a pipeline runs as one line."]);
    const apart = board("pipeline", ["vue-legal-docs-import", "vue-legal-query-builder"], []);
    expect(chainProblems(apart, reg)).toEqual([
      "Import documents is not connected to the other blocks.",
      "Search documents is not connected to the other blocks.",
    ]);
  });

  it("lets a database platform feed one tool from several, and asks a pipeline for one", () => {
    const modules = ["vue-legal-docs-import", "vue-legal-query-builder", "legal-blocks-full-text", "legal-annotation-kit"];
    const links: [number, number][] = [[0, 3], [1, 2], [2, 3]];
    expect(chainProblems(board("workspace", modules, links), reg)).toEqual([]);
    expect(chainProblems(board("pipeline", modules, links), reg)).toContain(
      "Annotate reads from more than one block, but a pipeline runs as one line.",
    );
  });

  it("lets a database platform keep tools apart, so long as each has what it needs", () => {
    expect(chainProblems(board("workspace", ["vue-legal-docs-import", "vue-legal-query-builder"], []), reg)).toEqual([]);
  });

  it("names a block that belongs in the other kind of platform", () => {
    expect(chainProblems(board("pipeline", ["vue-legal-docs-import", "vue-legal-ml-builder"], [[0, 1]]), reg)).toContain(
      "Train models needs a database. Add the database, or remove it.",
    );
  });

  it("knows which adapters fit between two blocks", () => {
    const m = (id: string) => reg.modules[id];
    expect(adaptersBetween(reg, m("vue-legal-query-builder"), m("legal-annotation-kit")).map((a) => a.id)).toEqual(["legal-blocks-full-text"]);
    expect(adaptersBetween(reg, m("legal-annotation-kit"), m("vue-legal-ml-builder")).map((a) => a.id)).toEqual(["legal-blocks-get-annotations"]);
    expect(adaptersBetween(reg, m("vue-legal-docs-import"), m("vue-legal-ml-builder")).map((a) => a.id)).toEqual(["legal-blocks-get-annotations"]);
  });
});
