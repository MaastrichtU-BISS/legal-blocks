// Everything that keeps a design from being exported, in words the person
// composing can act on. The composer disables Export while this is not empty,
// and the export endpoint refuses with the same list.

import type { Manifest } from "./manifest.js";
import type { Registry } from "./registry.js";
import type { Node, Pipeline } from "./pipeline.js";
import { requiresLogin } from "./pipeline.js";
import { chainProblems } from "./chain.js";

/** Modules that act as each person, in a platform where nobody signs in. */
export function unmetSignIn(p: Pipeline, reg: Registry): { node: Node; module: Manifest }[] {
  if (requiresLogin(p)) return [];
  return p.nodes.flatMap((node) => {
    const module = reg.modules[node.module];
    return module?.needsSignIn ? [{ node, module }] : [];
  });
}

export function notReady(p: Pipeline, reg: Registry): string[] {
  return [
    ...chainProblems(p, reg),
    ...unmetSignIn(p, reg).map(
      ({ node, module }) =>
        `${node.label || module.name} acts as each person, so this platform needs Sign-in. Add Sign-in.`,
    ),
  ];
}
