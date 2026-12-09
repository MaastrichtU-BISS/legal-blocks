// Resolving a block's input along the link the person drew.
//
// There is no "run the design" pass: a block asks for its input when it
// mounts, and the answer is the output of the block linked to it, adapted if
// the types differ but are compatible.

import { adapt, canAdapt } from "../adapters";
import { linksOf, type Pipeline, type Registry } from "@legal-blocks/manifest";
import { inputPort, configWithDefaults } from "../types";
import { bindingFor, type BindingContext } from "./bindings";

export interface ResolveEnv {
  pipeline: Pipeline;
  registry: Registry;
  annotator: number;
  /** The task these blocks are working on, when one is open. */
  taskId?: number;
  /**
   * What a dataset about to be created should be called.
   *
   * Set by the workspace when somebody is uploading, for the same reason
   * taskId is: the module producing the documents has no idea it is making a
   * dataset, let alone what to name it.
   */
  datasetName?: string;
  /**
   * Where in an annotator's queue to open. Set by the workspace when somebody
   * picks a document rather than carrying on from the top.
   */
  startPosition?: number;
  /**
   * The stored thing to open at, when the workspace opened one of a module's
   * own rows rather than the module as a whole: a model, say.
   */
  itemId?: string;
  /** Called when a module reports it has nothing left to do. */
  finished?: () => void;
  refresh(): void;
}

/**
 * Produces the value on `nodeId`'s output port, delegating to the module's
 * host binding.
 */
export async function produce(env: ResolveEnv, nodeId: string, portName: string): Promise<unknown> {
  const node = env.pipeline.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`unknown node "${nodeId}"`);
  const manifest = env.registry.modules[node.module];
  if (!manifest) throw new Error(`unknown module "${node.module}"`);

  return bindingFor(manifest.host).output(contextFor(env, nodeId), portName);
}

/**
 * Resolves the value arriving on `nodeId`'s input port: whatever the block
 * linked to it produces, converted if that port carries a different — but
 * adaptable — type.
 */
async function resolveInput(
  env: ResolveEnv,
  nodeId: string,
  portName: string,
): Promise<unknown> {
  const node = env.pipeline.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`unknown node "${nodeId}"`);
  const toType = inputPort(env.registry.modules[node.module]!, portName)?.type;

  for (const link of linksOf(env.pipeline, env.registry).filter((l) => l.to === nodeId)) {
    const source = env.pipeline.nodes.find((n) => n.id === link.from);
    const from = toType
      ? env.registry.modules[source?.module ?? ""]?.outputs?.find((out) => canAdapt(out.type, toType))
      : undefined;
    if (source && from && toType) {
      return adapt(from.type, toType, await produce(env, source.id, from.name));
    }
  }
  throw new Error(`nothing linked to "${nodeId}" produces what it reads on "${portName}"`);
}

function arrivingTypes(env: ResolveEnv, nodeId: string): string[] {
  return linksOf(env.pipeline, env.registry)
    .filter((l) => l.to === nodeId)
    .flatMap((l) => {
      const source = env.pipeline.nodes.find((n) => n.id === l.from);
      return env.registry.modules[source?.module ?? ""]?.outputs?.map((o) => o.type) ?? [];
    });
}

/** The context handed to a binding for one node. */
export function contextFor(env: ResolveEnv, nodeId: string): BindingContext {
  const node = env.pipeline.nodes.find((n) => n.id === nodeId)!;
  const manifest = env.registry.modules[node.module];
  return {
    nodeId,
    config: configWithDefaults(manifest, node),
    annotator: env.annotator,
    taskId: env.taskId,
    datasetName: env.datasetName,
    startPosition: env.startPosition,
    itemId: env.itemId,
    finished: env.finished,
    arriving: arrivingTypes(env, nodeId),
    input: (portName) => resolveInput(env, nodeId, portName),
    refresh: env.refresh,
  };
}
