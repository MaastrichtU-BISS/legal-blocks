// The registry: every module and adapter the composer can offer.

import type { Manifest } from "./manifest.js";

/**
 * A declared conversion between two port types.
 *
 * The registry uses these only to decide whether a connection is legal; the
 * conversion itself is a pure function in the frontend's adapter registry,
 * keyed by the same from/to pair.
 */
export interface Adapter {
  from: string;
  to: string;
  description?: string;
}

/** The set of modules and adapters available to the composer. */
export interface Registry {
  modules: Record<string, Manifest>;
  adapters: Adapter[];
}

/**
 * Assembles a registry from already-parsed manifests.
 *
 * Separate from reading files on purpose. The Go version coupled loading to a
 * filesystem, which meant the only way to test it was to have one; here the
 * checks live in a pure function that a bundler, a test or a directory read
 * can all call.
 */
export function buildRegistry(manifests: unknown[], adapters: unknown): Registry {
  const registry: Registry = { modules: {}, adapters: [] };

  for (const raw of manifests) {
    const m = raw as Manifest;
    if (!m || typeof m.id !== "string" || m.id === "") {
      throw new Error("a module manifest is missing its id");
    }
    if (registry.modules[m.id]) {
      throw new Error(`duplicate module id "${m.id}"`);
    }
    validateUpstream(m);
    registry.modules[m.id] = m;
  }

  if (!Array.isArray(adapters)) {
    throw new Error("adapters.json must contain an array");
  }
  registry.adapters = adapters as Adapter[];

  return registry;
}

/**
 * Checks that a declared upstream names a service the module actually uses.
 * A credential handed to a service nobody mounts is a token sitting in an
 * export for no reason.
 */
function validateUpstream(m: Manifest): void {
  if (!m.upstream) return;
  if (!m.upstream.service) {
    throw new Error(`${m.id}: upstream does not say which service makes the calls`);
  }
  if (!m.services?.includes(m.upstream.service)) {
    throw new Error(
      `${m.id}: upstream names service "${m.upstream.service}", ` +
        `which this module does not list in "services"`,
    );
  }
}

/**
 * Whether a value of type `from` can feed a port of type `to`, either directly
 * or through a declared adapter.
 */
export function canConnect(reg: Registry, from: string, to: string): boolean {
  if (from === to) return true;
  return reg.adapters.some((a) => a.from === from && a.to === to);
}

/** The registry's module ids in a stable order. */
export function moduleIds(reg: Registry): string[] {
  return Object.keys(reg.modules).sort();
}
