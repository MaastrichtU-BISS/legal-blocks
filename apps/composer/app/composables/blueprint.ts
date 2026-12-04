// Every connection the registry allows, as a graph to build a platform from.
//
// A node is a module, plus Sign-in. An edge runs from A to B when something A
// produces is what B needs to work on. Columns are topological ranks: a
// module sits one column right of the furthest module that can feed it, so
// every arrow points rightwards. Building is picking blocks in it: modules
// that need nothing, and anything a picked module feeds, so picks can branch
// into a tree (or a few) where the platform keeps a database. The arrows kept
// are the person's, not guessed: a block comes in connected from every pick
// that feeds it, and any arrow can be dropped or added. Sign-in has no edges
// and can be picked at any time.

import type { Kind, Link, Manifest, Registry } from "@legal-blocks/manifest";
import { accepts, feeds, inputOf, supportsKind } from "@legal-blocks/manifest";

export const SIGN_IN = "sign-in";

export interface BlueprintNode {
  id: string;
  name: string;
  icon?: string;
  /** Column: 0 for modules that need nothing. */
  rank: number;
  /** Position within the column. */
  row: number;
  /** Absent for Sign-in. */
  manifest?: Manifest;
}

export interface BlueprintEdge {
  from: string;
  to: string;
  /** What flows along it, such as corpus@1. */
  type: string;
}

export interface Blueprint {
  nodes: BlueprintNode[];
  edges: BlueprintEdge[];
}

const needs = inputOf;

export function blueprintGraph(reg: Registry): Blueprint {
  const modules = Object.values(reg.modules).sort((a, b) => a.name.localeCompare(b.name));
  const edges: BlueprintEdge[] = [];
  for (const a of modules) {
    for (const b of modules) {
      const input = needs(b);
      if (a.id === b.id || !input || !feeds(reg, a, b)) continue;
      const out = (a.outputs ?? []).find((o) => accepts(reg, o.type, input))!;
      edges.push({ from: a.id, to: b.id, type: out.type });
    }
  }

  // Longest path from a module that needs nothing. A registry with a cycle
  // would never settle, so it stops after one pass per module.
  const rank = new Map<string, number>(modules.map((m) => [m.id, 0]));
  for (let pass = 0; pass < modules.length; pass++) {
    let changed = false;
    for (const e of edges) {
      const next = rank.get(e.from)! + 1;
      if (next > rank.get(e.to)!) {
        rank.set(e.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const nodes: BlueprintNode[] = [
    { id: SIGN_IN, name: "Sign-in", icon: "user", rank: 0, row: 0 },
    ...modules.map((m) => ({ id: m.id, name: m.name, icon: m.icon, rank: rank.get(m.id)!, row: 0, manifest: m })),
  ];
  const rows = new Map<number, number>();
  for (const n of nodes) {
    n.row = rows.get(n.rank) ?? 0;
    rows.set(n.rank, n.row + 1);
  }
  return { nodes, edges };
}

/**
 * What may be picked next: any starting module (one that needs nothing), and
 * anything a picked module feeds. Picks can branch, so one import can feed
 * both Annotate and Get annotations, and two starts can feed one block.
 */
export function nextChoices(graph: Blueprint, picked: string[]): Set<string> {
  const starts = graph.nodes.filter((n) => n.manifest && !needs(n.manifest)).map((n) => n.id);
  const fed = graph.edges.filter((e) => picked.includes(e.from)).map((e) => e.to);
  return new Set([...starts, ...fed].filter((id) => !picked.includes(id)));
}

/** What has been picked: blocks in the order they were picked, and the arrows kept between them. */
export interface Picks {
  blocks: string[];
  links: Link[];
}

export const NO_PICKS: Picks = { blocks: [], links: [] };

const same = (a: Link, b: Link) => a.from === b.from && a.to === b.to;

/**
 * Picks a block, connected from every pick that can feed it: picked after
 * Import and Annotate, Get annotations takes from both. An arrow not wanted
 * is dropped with toggleLink.
 */
export function pickBlock(graph: Blueprint, picks: Picks, id: string): Picks {
  if (picks.blocks.includes(id) || !nextChoices(graph, picks.blocks).has(id)) return picks;
  const into = graph.edges.filter((e) => e.to === id && picks.blocks.includes(e.from));
  return { blocks: [...picks.blocks, id], links: [...picks.links, ...into.map(({ from, to }) => ({ from, to }))] };
}

/**
 * Drops a kept arrow, or keeps an arrow from a pick, picking the block it
 * leads to if it is not picked yet.
 */
export function toggleLink(graph: Blueprint, picks: Picks, link: Link): Picks {
  if (picks.links.some((l) => same(l, link))) {
    return withoutOrphans(graph, { blocks: picks.blocks, links: picks.links.filter((l) => !same(l, link)) });
  }
  if (!picks.blocks.includes(link.from) || !graph.edges.some((e) => same(e, link))) return picks;
  const blocks = picks.blocks.includes(link.to) ? picks.blocks : [...picks.blocks, link.to];
  return { blocks, links: [...picks.links, { from: link.from, to: link.to }] };
}

/** Takes a pick back, with its arrows and whatever only it fed. */
export function unpickBlock(graph: Blueprint, picks: Picks, id: string): Picks {
  return withoutOrphans(graph, {
    blocks: picks.blocks.filter((b) => b !== id),
    links: picks.links.filter((l) => l.from !== id && l.to !== id),
  });
}

/** A block that needs input keeps its place only while a kept arrow feeds it. */
function withoutOrphans(graph: Blueprint, picks: Picks): Picks {
  let { blocks, links } = picks;
  for (;;) {
    const orphan = blocks.find((b) => {
      const m = graph.nodes.find((n) => n.id === b)?.manifest;
      return m && needs(m) && !links.some((l) => l.to === b);
    });
    if (!orphan) return { blocks, links };
    blocks = blocks.filter((b) => b !== orphan);
    links = links.filter((l) => l.from !== orphan && l.to !== orphan);
  }
}

/**
 * A database when any picked module works only with one, or when the picks
 * are not one line (a branch, or two starts): a pipeline runs as one line.
 */
export function kindFor(picked: Manifest[], links: { from: string; to: string }[] = []): Kind {
  if (picked.some((m) => !supportsKind(m, "pipeline"))) return "workspace";
  const ids = picked.map((m) => m.id);
  const into = (id: string) => links.filter((l) => l.to === id).length;
  const out = (id: string) => links.filter((l) => l.from === id).length;
  const line = ids.filter((id) => into(id) === 0).length <= 1 && ids.every((id) => into(id) <= 1 && out(id) <= 1);
  return line ? "pipeline" : "workspace";
}

/**
 * The picked modules and their links as a graph of their own, with columns
 * worked out again, so the board can lay them out like the blueprint.
 */
export function pickedGraph(graph: Blueprint, picks: Picks): Blueprint {
  const edges = graph.edges.filter((e) => picks.links.some((l) => same(l, e)));
  const nodes = graph.nodes.filter((n) => picks.blocks.includes(n.id)).map((n) => ({ ...n, rank: 0, row: 0 }));
  for (let pass = 0; pass < nodes.length; pass++) {
    for (const e of edges) {
      const from = nodes.find((n) => n.id === e.from)!;
      const to = nodes.find((n) => n.id === e.to)!;
      if (from.rank + 1 > to.rank) to.rank = from.rank + 1;
    }
  }
  return { nodes, edges };
}

export interface Spot {
  x: number;
  y: number;
}

/** A stretch of an arrow running straight across a column it passes. */
export interface Lane {
  left: number;
  right: number;
  y: number;
}

export interface BlueprintLayout {
  spots: Map<string, Spot>;
  /** For an arrow that skips columns, the lanes it runs along, by "from>to". */
  lanes: Map<string, Lane[]>;
}

/** How tall a lane is: the room an arrow passing a column keeps for itself. */
const LANE_H = 18;

/**
 * Where each node goes so the arrows are easy to follow. One column per rank;
 * an arrow that skips columns gets a lane in each column it passes, which
 * takes room there like a small node, so blocks are kept out of its way and it
 * is drawn along those lanes. Within a column each node and lane sits level
 * with what it connects to, so arrows run as flat as they can: a few passes
 * left to right (following what feeds it) and right to left (what it feeds),
 * each ending with the column pushed apart so nothing overlaps. Nodes with no
 * arrows go at the bottom of the first column. `heightOf` is a node's height.
 */
export function layoutBlueprint(
  graph: Blueprint,
  heightOf: (n: BlueprintNode) => number,
  sizes = { width: 152, gapX: 104, gapY: 32, pad: 24 },
): BlueprintLayout {
  type Item = { id: string; rank: number; height: number };
  const linked = new Set(graph.edges.flatMap((e) => [e.from, e.to]));
  const real = graph.nodes.filter((n) => linked.has(n.id));
  const loose = graph.nodes.filter((n) => !linked.has(n.id));
  const rankOf = new Map(graph.nodes.map((n) => [n.id, n.rank]));

  const items: Item[] = real.map((n) => ({ id: n.id, rank: n.rank, height: heightOf(n) }));
  const hops: { from: string; to: string }[] = [];
  const laneIds = new Map<string, string[]>();
  for (const e of graph.edges) {
    const ids: string[] = [];
    let prev = e.from;
    for (let r = rankOf.get(e.from)! + 1; r < rankOf.get(e.to)!; r++) {
      const id = `lane:${e.from}>${e.to}:${r}`;
      items.push({ id, rank: r, height: LANE_H });
      hops.push({ from: prev, to: id });
      ids.push(id);
      prev = id;
    }
    hops.push({ from: prev, to: e.to });
    laneIds.set(`${e.from}>${e.to}`, ids);
  }

  const ranks = Math.max(0, ...items.map((i) => i.rank));
  const column = (r: number) => items.filter((i) => i.rank === r);
  const centre = new Map<string, number>();

  function settle(r: number, want: (i: Item) => number | undefined) {
    const col = column(r).map((i) => ({ i, at: want(i) ?? centre.get(i.id) ?? 0 }));
    col.sort((a, b) => a.at - b.at);
    let floor = -Infinity;
    for (const c of col) {
      const top = Math.max(c.at - c.i.height / 2, floor);
      centre.set(c.i.id, top + c.i.height / 2);
      floor = top + c.i.height + sizes.gapY;
    }
  }
  const mean = (ids: string[]) => {
    const ys = ids.map((id) => centre.get(id)).filter((y): y is number => y !== undefined);
    return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : undefined;
  };
  const feeders = (id: string) => hops.filter((h) => h.to === id).map((h) => h.from);
  const fed = (id: string) => hops.filter((h) => h.from === id).map((h) => h.to);

  settle(0, () => undefined);
  for (let pass = 0; pass < 6; pass++) {
    for (let r = 1; r <= ranks; r++) settle(r, (i) => mean(feeders(i.id)));
    for (let r = ranks - 1; r >= 0; r--) settle(r, (i) => mean(fed(i.id)));
  }

  const colX = (r: number) => sizes.pad + r * (sizes.width + sizes.gapX);
  // Wherever the passes left the column, the drawing starts at the top.
  const top = Math.min(...items.map((i) => centre.get(i.id)! - i.height / 2));
  const y = (i: Item) => sizes.pad + centre.get(i.id)! - i.height / 2 - top;

  const spots = new Map<string, Spot>();
  for (const i of items) if (!i.id.startsWith("lane:")) spots.set(i.id, { x: colX(i.rank), y: y(i) });
  const lanes = new Map<string, Lane[]>();
  for (const [key, ids] of laneIds) {
    lanes.set(
      key,
      ids.map((id) => {
        const i = items.find((x) => x.id === id)!;
        return { left: colX(i.rank), right: colX(i.rank) + sizes.width, y: y(i) + LANE_H / 2 };
      }),
    );
  }

  let below = Math.max(sizes.pad, ...items.map((i) => y(i) + i.height + sizes.gapY));
  for (const n of loose) {
    spots.set(n.id, { x: colX(0), y: below });
    below += heightOf(n) + sizes.gapY;
  }
  return { spots, lanes };
}
