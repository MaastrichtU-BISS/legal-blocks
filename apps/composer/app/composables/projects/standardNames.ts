import type { Pipeline, Registry } from "@legal-blocks/manifest";

/**
 * The design with every block under its module's name. Boards saved when blocks
 * could be renamed may hold a name that nobody can change any more.
 */
export function withStandardNames(pipeline: Pipeline, registry: Registry): Pipeline {
  return {
    ...pipeline,
    nodes: pipeline.nodes.map((node) => ({ ...node, label: registry.modules[node.module]?.name ?? node.label })),
  };
}
