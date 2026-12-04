// What keeps a design from being exported, as far as its blocks and links go.
//
// The composer lets blocks go anywhere and connect anyhow, and checks only
// when somebody exports: a board you can play with and then tidy is easier to
// think on than one that refuses each move. So this is asked of whatever the
// board holds, and says, where it can, which adapter would fix a link.

import type { Registry } from "./manifest.js";
import { supportsKind } from "./manifest.js";
import type { Pipeline } from "./pipeline.js";
import { exportKind } from "./pipeline.js";
import { adaptersBetween, feeds, inputOf, linksOf } from "./links.js";
import { nounFor } from "./nouns.js";

function list(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : (names[0] ?? "");
}

export function chainProblems(p: Pipeline, reg: Registry): string[] {
  const kind = exportKind(p);
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const moduleOf = (id: string) => reg.modules[byId.get(id)?.module ?? ""];
  const name = (id: string) => byId.get(id)?.label || moduleOf(id)?.name || id;
  const links = linksOf(p, reg).filter((l) => byId.has(l.from) && byId.has(l.to));
  const problems: string[] = [];

  for (const node of p.nodes) {
    const m = reg.modules[node.module];
    if (m && !supportsKind(m, kind)) {
      problems.push(
        kind === "workspace"
          ? `${name(node.id)} only works without a database. Remove it, or remove the database.`
          : `${name(node.id)} needs a database. Add the database, or remove it.`,
      );
    }
  }

  for (const l of links) {
    const from = moduleOf(l.from);
    const to = moduleOf(l.to);
    if (feeds(reg, from, to)) continue;
    const input = inputOf(to);
    if (!input) {
      problems.push(`${name(l.to)} starts a chain of its own, so nothing can feed it. Remove the connection from ${name(l.from)}.`);
      continue;
    }
    const via = adaptersBetween(reg, from, to).map((a) => a.name);
    problems.push(
      `${name(l.from)} cannot feed ${name(l.to)}: it needs ${nounFor(input.type)}.` +
        (via.length ? ` Put ${list(via)} in between.` : ""),
    );
  }

  for (const node of p.nodes) {
    const input = inputOf(reg.modules[node.module]);
    if (!input || links.some((l) => l.to === node.id)) continue;
    const providers = Object.values(reg.modules)
      .filter((m) => m.id !== node.module && supportsKind(m, kind) && feeds(reg, m, reg.modules[node.module]))
      .map((m) => m.name);
    problems.push(
      `${name(node.id)} needs ${nounFor(input.type)}, but nothing is connected to it.` +
        (providers.length ? ` Connect ${list(providers)} to it.` : ""),
    );
  }

  if (kind === "pipeline" && p.nodes.length > 1) {
    for (const node of p.nodes) {
      const out = links.filter((l) => l.from === node.id).length;
      const into = links.filter((l) => l.to === node.id).length;
      if (out > 1) problems.push(`${name(node.id)} feeds more than one block, but a pipeline runs as one line.`);
      if (into > 1) problems.push(`${name(node.id)} reads from more than one block, but a pipeline runs as one line.`);
      if (out === 0 && !links.some((l) => l.to === node.id)) {
        problems.push(`${name(node.id)} is not connected to the other blocks.`);
      }
    }
  }
  return problems;
}
