// Whether the steps of a design join up, and what to say when they do not.
//
// The composer lets blocks go anywhere and checks only when somebody exports:
// a board you can arrange freely and then tidy is easier to think on than one
// that refuses each move. So this is asked of whatever order the board is in.

import type { Manifest, Registry } from "./manifest.js";
import { canConnect, supportsKind } from "./manifest.js";
import type { Pipeline } from "./pipeline.js";
import { exportKind } from "./pipeline.js";
import { nounFor } from "./sources.js";

function required(m: Manifest | undefined) {
  return m?.inputs?.find((p) => p.required);
}

/**
 * For each step of a pipeline, whether it reads what the step before it
 * produces: joins[i] is the join between step i - 1 and step i, and joins[0]
 * is false. A step that starts a chain of its own joins nothing.
 */
export function joins(p: Pipeline, reg: Registry): boolean[] {
  return p.nodes.map((node, i) => {
    if (i === 0) return false;
    const input = required(reg.modules[node.module]);
    const before = reg.modules[p.nodes[i - 1]!.module];
    return !!input && (before?.outputs ?? []).some((out) => canConnect(reg, out.type, input.type));
  });
}

/** Why the steps, in this order and this kind of platform, cannot be exported. */
export function chainProblems(p: Pipeline, reg: Registry): string[] {
  const kind = exportKind(p);
  const name = (i: number) => {
    const node = p.nodes[i]!;
    return node.label || reg.modules[node.module]?.name || node.module;
  };
  const problems: string[] = [];
  const joined = joins(p, reg);

  p.nodes.forEach((node, i) => {
    const m = reg.modules[node.module];
    if (!m) return;
    if (!supportsKind(m, kind)) {
      problems.push(
        kind === "workspace"
          ? `${name(i)} only works without a database. Remove it, or remove the database.`
          : `${name(i)} needs a database. Add the database, or remove it.`,
      );
      return;
    }
    if (kind !== "pipeline" || joined[i]) return;

    const input = required(m);
    if (i === 0 && input) {
      problems.push(`${name(i)} needs ${nounFor(input.type)} to work on, so it cannot go first. Put a step that provides them before it.`);
    } else if (i > 0 && input) {
      problems.push(`${name(i)} cannot read what ${name(i - 1)} produces: it needs ${nounFor(input.type)}.`);
    } else if (i > 0) {
      problems.push(`${name(i)} starts a chain of its own, so it cannot follow ${name(i - 1)}. Move it to the start.`);
    }
  });
  return problems;
}
