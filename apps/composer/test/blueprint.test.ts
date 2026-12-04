import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import type { Registry } from "@legal-blocks/manifest";
import { loadRegistry } from "../../../packages/manifest/src/registry-fs";
import {
  blueprintGraph,
  kindFor,
  layoutBlueprint,
  nextChoices,
  NO_PICKS,
  pickBlock,
  SIGN_IN,
  toggleLink,
  unpickBlock,
  type Picks,
} from "../app/composables/blueprint";

let reg: Registry;
beforeAll(async () => {
  reg = await loadRegistry(fileURLToPath(new URL("../../../registry", import.meta.url)));
});

describe("the blueprint graph", () => {
  it("draws an arrow wherever one module feeds another", () => {
    const { edges } = blueprintGraph(reg);
    const has = (from: string, to: string) => edges.some((e) => e.from === from && e.to === to);
    expect(has("vue-legal-docs-import", "legal-annotation-kit")).toBe(true);
    expect(has("vue-legal-query-builder", "legal-blocks-full-text")).toBe(true);
    expect(has("legal-blocks-full-text", "legal-annotation-kit")).toBe(true);
    expect(has("vue-legal-ml-builder", "vue-fair-publisher")).toBe(true);
    expect(has("legal-annotation-kit", "legal-blocks-get-annotations")).toBe(true);
    expect(has("vue-legal-docs-import", "legal-blocks-get-annotations")).toBe(true);
    expect(has("legal-blocks-get-annotations", "vue-legal-ml-builder")).toBe(true);
    expect(has("vue-legal-docs-import", "vue-legal-ml-builder")).toBe(false);
    expect(has("legal-blocks-get-annotations", "vue-fair-publisher")).toBe(true);
    expect(has("vue-legal-query-builder", "legal-annotation-kit")).toBe(false);
    expect(edges.some((e) => e.from === e.to)).toBe(false);
  });

  it("puts each module right of everything that can feed it", () => {
    const { nodes, edges } = blueprintGraph(reg);
    const rank = new Map(nodes.map((n) => [n.id, n.rank]));
    for (const e of edges) expect(rank.get(e.to)!).toBeGreaterThan(rank.get(e.from)!);
    expect(rank.get(SIGN_IN)).toBe(0);
    expect(rank.get("vue-legal-docs-import")).toBe(0);
  });

  it("offers starting modules, then anything a pick feeds, so picks can branch", () => {
    const graph = blueprintGraph(reg);
    const first = nextChoices(graph, []);
    expect(first.has("vue-legal-docs-import")).toBe(true);
    expect(first.has("legal-annotation-kit")).toBe(false);
    expect(first.has(SIGN_IN)).toBe(false);
    const afterImport = nextChoices(graph, ["vue-legal-docs-import"]);
    expect(afterImport.has("legal-annotation-kit")).toBe(true);
    expect(afterImport.has("legal-blocks-get-annotations")).toBe(true);
    expect(afterImport.has("vue-legal-query-builder")).toBe(true); // another start
    // Import picked, then Annotate: Import can still branch to Get annotations.
    expect(nextChoices(graph, ["vue-legal-docs-import", "legal-annotation-kit"]).has("legal-blocks-get-annotations")).toBe(true);
  });

  const IMPORT = "vue-legal-docs-import";
  const ANNOTATE = "legal-annotation-kit";
  const METRICS = "vue-iaa-metrics";
  const GET = "legal-blocks-get-annotations";
  const TRAIN = "vue-legal-ml-builder";
  const arrows = (p: Picks) => p.links.map((l) => `${l.from}>${l.to}`).sort();
  const pickAll = (ids: string[]) => {
    const graph = blueprintGraph(reg);
    return ids.reduce((p, id) => pickBlock(graph, p, id), NO_PICKS);
  };

  it("connects a pick from every pick that feeds it", () => {
    const p = pickAll([IMPORT, ANNOTATE, METRICS, GET, TRAIN]);
    expect(p.blocks).toEqual([IMPORT, ANNOTATE, METRICS, GET, TRAIN]);
    expect(arrows(p)).toEqual([
      `${ANNOTATE}>${GET}`,
      `${ANNOTATE}>${METRICS}`,
      `${GET}>${TRAIN}`,
      `${IMPORT}>${ANNOTATE}`,
      `${IMPORT}>${GET}`,
    ]);
  });

  it("drops a kept arrow, and adds one from a pick", () => {
    const graph = blueprintGraph(reg);
    const p = pickAll([IMPORT, ANNOTATE, GET]);
    const dropped = toggleLink(graph, p, { from: IMPORT, to: GET });
    expect(arrows(dropped)).toEqual([`${ANNOTATE}>${GET}`, `${IMPORT}>${ANNOTATE}`]);
    expect(arrows(toggleLink(graph, dropped, { from: IMPORT, to: GET }))).toEqual(arrows(p));
    // Adding an arrow to a block not yet picked picks it.
    const more = toggleLink(graph, p, { from: ANNOTATE, to: METRICS });
    expect(more.blocks).toContain(METRICS);
    // An arrow from a block that is not picked is not added.
    expect(toggleLink(graph, p, { from: METRICS, to: GET })).toBe(p);
  });

  it("takes back a block left with no arrow in, and whatever only it fed", () => {
    const graph = blueprintGraph(reg);
    const p = pickAll([IMPORT, ANNOTATE, METRICS, GET, TRAIN]);
    expect(unpickBlock(graph, p, ANNOTATE).blocks).toEqual([IMPORT, GET, TRAIN]);
    expect(unpickBlock(graph, p, IMPORT)).toEqual(NO_PICKS);
    expect(toggleLink(graph, p, { from: ANNOTATE, to: METRICS }).blocks).toEqual([IMPORT, ANNOTATE, GET, TRAIN]);
  });

  it("lets Agreement metrics and Explore documents end a branch: they hand nothing on", () => {
    const graph = blueprintGraph(reg);
    expect(graph.edges.some((e) => e.from === METRICS)).toBe(false);
    expect(graph.edges.some((e) => e.from === "vue-legal-docs-visualizer")).toBe(false);
  });

  it("needs a database when a picked module only works with one, or the picks branch", () => {
    const m = (id: string) => reg.modules[id]!;
    const branched = ["vue-legal-docs-import", "legal-annotation-kit", "vue-legal-docs-visualizer"].map(m);
    // Search feeding both Explore and Get full text is a branch.
    const both = pickAll(["vue-legal-query-builder", "vue-legal-docs-visualizer", "legal-blocks-full-text"]);
    expect(kindFor(both.blocks.map(m), both.links)).toBe("workspace");
    const line = pickAll(["vue-legal-query-builder", "legal-blocks-full-text", "legal-annotation-kit"]);
    expect(kindFor(line.blocks.map(m), line.links)).toBe("pipeline");
    const view = pickAll(["vue-legal-query-builder", "vue-legal-docs-visualizer"]);
    expect(kindFor(view.blocks.map(m), view.links)).toBe("pipeline");
    expect(kindFor(branched, [{ from: "vue-legal-docs-import", to: "legal-annotation-kit" }])).toBe("workspace");
    expect(kindFor([m("vue-legal-docs-import"), m("legal-annotation-kit")], [{ from: "vue-legal-docs-import", to: "legal-annotation-kit" }])).toBe("pipeline");
    expect(kindFor([m("vue-legal-docs-import"), m("legal-blocks-get-annotations"), m("vue-legal-ml-builder")])).toBe("workspace");
  });
});

describe("laying the blueprint out", () => {
  it("points every arrow rightwards and lets no two blocks overlap", () => {
    const graph = blueprintGraph(reg);
    const h = (n: { manifest?: { role?: string } }) => (n.manifest?.role === "adapter" ? 64 : 104);
    const { spots, lanes } = layoutBlueprint(graph, h);
    for (const e of graph.edges) expect(spots.get(e.to)!.x).toBeGreaterThan(spots.get(e.from)!.x);
    const boxes = graph.nodes.map((n) => ({ ...spots.get(n.id)!, h: h(n) }));
    for (const a of boxes) {
      for (const b of boxes) {
        if (a === b || a.x !== b.x) continue;
        expect(a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
    }
    expect(spots.get(SIGN_IN)!.x).toBe(24);
    expect(Math.min(...[...spots.values()].map((s) => s.y))).toBe(24);

    // An arrow that skips columns runs along lanes that no block sits on.
    const long = lanes.get("vue-legal-docs-import>legal-annotation-kit")!;
    expect(long.length).toBeGreaterThan(0);
    for (const lane of long) {
      for (const b of boxes) {
        if (b.x !== lane.left) continue;
        expect(lane.y < b.y || lane.y > b.y + b.h).toBe(true);
      }
    }
  });
});
