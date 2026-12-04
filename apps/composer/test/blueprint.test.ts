import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import type { Registry } from "@legal-blocks/manifest";
import { loadRegistry } from "../../../packages/manifest/src/registry-fs";
import { blueprintGraph, kindFor, layoutBlueprint, nextChoices, pickedLinks, SIGN_IN, unpick } from "../app/composables/blueprint";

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

  it("keeps the picks' arrows, without shortcuts a longer picked route covers", () => {
    const graph = blueprintGraph(reg);
    const links = (ids: string[]) => pickedLinks(graph, ids).map((e) => `${e.from}>${e.to}`).sort();
    expect(links(["vue-legal-docs-import", "legal-annotation-kit", "legal-blocks-get-annotations"])).toEqual([
      "legal-annotation-kit>legal-blocks-get-annotations",
      "vue-legal-docs-import>legal-annotation-kit",
    ]);
    // Two sources feeding one block keep both arrows.
    expect(links(["vue-legal-docs-import", "vue-legal-query-builder", "legal-blocks-full-text", "legal-annotation-kit"])).toEqual([
      "legal-blocks-full-text>legal-annotation-kit",
      "vue-legal-docs-import>legal-annotation-kit",
      "vue-legal-query-builder>legal-blocks-full-text",
    ]);
  });

  it("takes a pick back with whatever only it fed", () => {
    const graph = blueprintGraph(reg);
    const picked = ["vue-legal-docs-import", "legal-annotation-kit", "vue-iaa-metrics", "legal-blocks-get-annotations"];
    expect(unpick(graph, picked, "legal-annotation-kit")).toEqual(["vue-legal-docs-import", "legal-blocks-get-annotations"]);
    expect(unpick(graph, picked, "vue-legal-docs-import")).toEqual([]);
  });

  it("needs a database when a picked module only works with one, or the picks branch", () => {
    const m = (id: string) => reg.modules[id]!;
    const graph = blueprintGraph(reg);
    const branched = ["vue-legal-docs-import", "legal-annotation-kit", "vue-legal-docs-visualizer"].map(m);
    expect(kindFor([m("vue-legal-query-builder"), m("vue-legal-docs-visualizer"), m("legal-blocks-full-text")], pickedLinks(graph, ["vue-legal-query-builder", "vue-legal-docs-visualizer", "legal-blocks-full-text"]))).toBe("pipeline");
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
