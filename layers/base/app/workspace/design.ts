// What each block of a design is for, as far as the workspace is concerned.
//
// Nothing here names a module. A block's part is read from what its manifest
// declares — its kind, its ports, the host contract it implements — which is
// the same vocabulary the composer uses to decide what may connect to what.

import { keepsRequest, linksOf } from "@legal-blocks/manifest";
import type { Manifest, Node, Pipeline, Registry } from "@legal-blocks/manifest";

export interface Block {
  node: Node;
  manifest: Manifest;
}

export interface Design {
  /** Blocks kept as what was asked (Port.keep), such as Search documents: each gets a Searches tab. */
  keepers: Block[];
  /** Blocks that bring documents in and store them, such as Import documents. */
  sources: Block[];
  /** Steps that turn what a source found into documents, such as Get full text after an import. */
  preparers: Block[];
  /** Blocks that work on a task: Annotate, Agreement metrics. */
  taskModules: Block[];
  /** Train models. */
  mlModules: Block[];
  /** Get annotations. */
  trainingSources: Block[];
  /** Publish to Zenodo. */
  publishers: Block[];
  /** The blocks a block feeds, in the order they were placed. */
  consumersOf(nodeId: string): Block[];
}

const speaks = (m: Manifest, type: string) =>
  [...(m.inputs ?? []), ...(m.outputs ?? [])].some((p) => p.type === type);

const outputs = (m: Manifest, type: string) => (m.outputs ?? []).some((p) => p.type === type);

export function readDesign(pipeline: Pipeline, registry: Registry): Design {
  const blocks: Block[] = pipeline.nodes.flatMap((node) => {
    const manifest = registry.modules[node.module];
    return manifest ? [{ node, manifest }] : [];
  });
  const links = linksOf(pipeline, registry);

  const consumersOf = (nodeId: string) => {
    const to = new Set(links.filter((l) => l.from === nodeId).map((l) => l.to));
    return blocks.filter((b) => to.has(b.node.id));
  };

  const keepers = blocks.filter((b) => keepsRequest(b.manifest));
  // What a search feeds opens with the search, in its Searches tab.
  const fedByKeeper = new Set(keepers.flatMap((k) => consumersOf(k.node.id)).map((b) => b.node.id));
  const byHost = (host: string) => blocks.filter((b) => b.manifest.host === host);

  return {
    keepers,
    sources: blocks.filter((b) => b.manifest.kind === "source" && !keepsRequest(b.manifest)),
    preparers: blocks.filter(
      ({ node, manifest }) =>
        manifest.kind !== "source" &&
        (manifest.inputs ?? []).some((p) => p.required) &&
        outputs(manifest, "corpus@1") &&
        !fedByKeeper.has(node.id),
    ),
    // Adapters are left out: Get annotations reads tasks too, but it has its
    // own tab, and listing it in every open task would be a second way in.
    taskModules: blocks.filter(
      ({ manifest }) => manifest.kind !== "source" && manifest.role !== "adapter" && speaks(manifest, "annotated-task@1"),
    ),
    // By contract rather than by service: publishing uses the ML service too.
    mlModules: byHost("MLAdapter"),
    trainingSources: byHost("TrainingSource"),
    publishers: byHost("PublishingAdapter"),
    consumersOf,
  };
}

/** Whether anything here makes or reads stored documents, and so needs a Documents tab. */
export function storesDocuments(d: Design): boolean {
  const searchSavesText = d.keepers.some((k) => d.consumersOf(k.node.id).some((c) => outputs(c.manifest, "corpus@1")));
  return (
    searchSavesText ||
    [d.sources, d.preparers, d.taskModules, d.trainingSources].some((blocks) => blocks.length > 0)
  );
}

/** "Visualize" when a block after the search shows what it found; otherwise it only runs again. */
export function rerunLabel(d: Design, nodeId: string): string {
  return d.consumersOf(nodeId).some((c) => !c.manifest.outputs?.length) ? "Visualize" : "Run again";
}
