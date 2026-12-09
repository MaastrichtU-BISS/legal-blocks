// Building a platform from the blueprint is picking blocks in it: modules that
// need nothing, and anything a picked module feeds, so picks can branch into
// a tree (or a few). The arrows kept are the person's, not guessed: a block
// comes in connected from every pick that feeds it, and any arrow can be
// dropped or added. Sign-in can be picked at any time.

import type { Link } from "@legal-blocks/manifest";
import { inputOf } from "@legal-blocks/manifest";
import { ranks, type Blueprint } from "./graph";

/**
 * What may be picked next: any starting module (one that needs nothing), and
 * anything a picked module feeds. Picks can branch, so one import can feed
 * both Annotate and Get annotations, and two starts can feed one block.
 */
export function nextChoices(graph: Blueprint, picked: string[]): Set<string> {
  const starts = graph.nodes.filter((n) => n.manifest && !inputOf(n.manifest)).map((n) => n.id);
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
      return m && inputOf(m) && !links.some((l) => l.to === b);
    });
    if (!orphan) return { blocks, links };
    blocks = blocks.filter((b) => b !== orphan);
    links = links.filter((l) => l.from !== orphan && l.to !== orphan);
  }
}

/**
 * The picked modules and their links as a graph of their own, with columns
 * worked out again, so the board can lay them out like the blueprint.
 */
export function pickedGraph(graph: Blueprint, picks: Picks): Blueprint {
  const edges = graph.edges.filter((e) => picks.links.some((l) => same(l, e)));
  const nodes = graph.nodes.filter((n) => picks.blocks.includes(n.id));
  const rank = ranks(nodes.map((n) => n.id), edges);
  return { nodes: nodes.map((n) => ({ ...n, rank: rank.get(n.id)!, row: 0 })), edges };
}
