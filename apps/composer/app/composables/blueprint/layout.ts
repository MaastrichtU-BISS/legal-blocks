// Where each blueprint node goes on the canvas, so its arrows are easy to follow.

import type { Blueprint, BlueprintNode } from "./graph";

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
