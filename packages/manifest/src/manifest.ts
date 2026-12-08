// The module contract — the "linking factor" that lets independently
// developed packages be wired together without the composer knowing anything
// about them.
//
// Every module ships a <id>.module.json describing what it renders, what data
// it consumes and produces, and what it needs configured. Those files live in
// this repo's registry/ directory during the proof of concept so the npm
// packages do not all need republishing at once; the format is exactly the one
// they will carry at their own package roots, so moving them later is a file
// move and nothing else.

import type { Kind, ModuleKind, Runtime } from "./kinds.js";
import { worksIn } from "./kinds.js";

/**
 * One named connection point carrying a versioned data type such as
 * "corpus@1". Two ports may be connected when their types are equal, or when
 * an adapter is registered for the pair.
 */
export interface Port {
  name: string;
  type: string;
  required?: boolean;
  /** Other types this input also reads, such as annotated tasks as well as documents. */
  alsoAccepts?: string[];
  /**
   * What the platform stores of an output. "request" keeps what was asked,
   * never what came back: a search can find thousands of cases, and the next
   * block reads them straight from the page. Running a kept request again gets
   * whatever is current, which is the point. Absent: the block stores its own
   * work, as an import does.
   */
  keep?: "request";
}

/** Whether a module's output is kept as the request that made it. */
export function keepsRequest(m: { outputs?: Port[] } | undefined): boolean {
  return (m?.outputs ?? []).some((p) => p.keep === "request");
}

/**
 * One setting the composer renders as a form control and writes into the
 * node's config in pipeline.json.
 *
 * `worksIn` limits a field to the kinds of export it makes sense in. A setting
 * describing one task — its labels, its annotation level — belongs to the
 * composer only in a pipeline, because a workspace has a screen for making
 * tasks. Leave it out for a field that applies to both, such as a deployment
 * URL.
 */
export interface ConfigField {
  key: string;
  label: string;
  /**
   * A "secret" is a credential. It is never written into pipeline.json and
   * never sent to a browser: the export puts it in its own file and the
   * platform keeps it server-side, so a platform can call an API on its users'
   * behalf without handing them the key.
   */
  type: "text" | "number" | "select" | "labelset" | "secret" | "json";
  default?: unknown;
  options?: string[];
  /**
   * What a select shows for each option, by option value. The value is what
   * pipeline.json stores and code compares against; the label is for whoever
   * is choosing. An option without one shows its value.
   */
  optionLabels?: Record<string, string>;
  /** Shown behind an info icon next to the label. */
  help?: string;
  /** Marked with an asterisk. The composer shows it; nothing enforces it. */
  required?: boolean;
  worksIn?: Kind[];
  /**
   * Hands the setting to one of the module's services as an environment
   * variable, rather than to the page: where to publish, say, is the ML
   * service's business. The export writes it into that service's environment.
   */
  serviceEnv?: { service: string; name: string };
  /**
   * Shows the field only while other settings on the same node have one of
   * the given values — the template picker only in guided mode, the upload
   * only when uploading. See fieldShown for how a hidden setting is treated.
   */
  showWhen?: Record<string, string | string[]>;
  /**
   * Where the value is obtained — an account page for a token, say. The
   * composer renders it next to the field, because a setting nobody knows how
   * to fill in may as well not exist.
   */
  link?: string;
  linkText?: string;
}

export function isSecret(field: ConfigField): boolean {
  return field.type === "secret";
}

/**
 * Whether a field is in play for a node's config, given its showWhen.
 *
 * Transitive: a field depending on a setting that is itself hidden is hidden
 * too, so choosing free-form hides the template picker even though the
 * template source it depends on still holds "template".
 *
 * A condition on a setting the node never recorded hides nothing. That is a
 * pipeline written before the setting existed, and it should keep behaving as
 * it did.
 */
export function fieldShown(
  field: ConfigField,
  fields: ConfigField[],
  config: Record<string, unknown>,
  seen: Set<string> = new Set(),
): boolean {
  if (!field.showWhen || seen.has(field.key)) return true;
  seen.add(field.key);
  for (const [key, wanted] of Object.entries(field.showWhen)) {
    if (!(key in config)) continue;
    const allowed = Array.isArray(wanted) ? wanted : [wanted];
    if (!allowed.includes(String(config[key]))) return false;
    const parent = fields.find((f) => f.key === key);
    if (parent && !fieldShown(parent, fields, config, seen)) return false;
  }
  return true;
}

/** Whether a config field is offered for the given kind of export. */
export function appliesIn(field: ConfigField, kind: Kind): boolean {
  return worksIn(field.worksIn, kind);
}

/**
 * Which component to mount for a web module. `package` is the npm package
 * name; `component` is a named export from it.
 */
export interface Entry {
  package: string;
  component: string;
  style?: string;
}

/** An outside API a module's service depends on. */
export interface Upstream {
  /**
   * The id of the service that makes the calls. It must also appear in
   * `services`.
   */
  service: string;
  /**
   * The config field holding the API's address. A node without one — the
   * usual case — calls `baseUrl`.
   */
  baseUrlKey: string;
  /** The address to call when the node does not set one. */
  baseUrl?: string;
  /** The secret config field holding the credential. */
  tokenKey?: string;
  /**
   * Lets a deployment supply the credential at run time instead of shipping
   * it, and takes precedence over anything in the export.
   */
  envVar?: string;
}

/** One module's complete declaration. */
export interface Manifest {
  id: string;
  name: string;
  description?: string;
  version?: string;
  kind: ModuleKind;
  runtime: Runtime;

  entry?: Entry;

  /**
   * Limits the module to the kinds of export it belongs in. A pure view works
   * in both; a download step only makes sense in a pipeline, where nothing is
   * stored and that is the only way work leaves. Empty means both.
   */
  worksIn?: Kind[];

  inputs?: Port[];
  outputs?: Port[];

  /**
   * The data-access contract the runtime must implement for this module —
   * "AnnotationSource" for legal-annotation-kit, "MetricsSource" for
   * vue-iaa-metrics. The packages were already built this way; the runtime
   * supplies the implementation, backed by the platform's store.
   */
  host?: string;

  /**
   * Service ids this module calls at runtime. The platform mounts only the
   * services a pipeline actually references.
   */
  services?: string[];

  /**
   * Declares that one of this module's services calls an API outside the
   * platform, and where its credentials come from. The platform hands them to
   * that service at startup; the module calls the service and never holds a
   * token. Without this the only way to authenticate from the frontend is to
   * ship the token to it, which is what the package's own documentation
   * suggests and exactly what should be avoided.
   */
  upstream?: Upstream;

  config?: ConfigField[];

  /**
   * Which picture stands for this module, as a name from a small shared
   * vocabulary — "upload", "search", "annotate", "chart", "graph".
   *
   * A name rather than an image so the manifest stays readable and the drawing
   * stays with whoever is drawing. Absent is fine: the composer falls back to a
   * neutral mark, which is better than a wrong one.
   *
   * This is the way round it has to be. The composer knowing "the annotation
   * module gets the highlighter" would be a module name in composer code,
   * which is the one thing neither program is allowed to hold.
   */
  icon?: string;

  /**
   * Whether this module stores data in the platform's database when persistent
   * storage is on. Absent (or false) means it runs in memory and keeps nothing.
   * Only meaningful when the platform has persistent storage enabled.
   */
  storage?: boolean;

  /**
   * Whether the module only makes sense when people sign in: it acts as each
   * person, such as publishing under their own account. The composer will not
   * export a platform that has it and no sign-in.
   */
  needsSignIn?: boolean;

  /**
   * "adapter" for a block that only converts one kind of data into another,
   * such as fetching the full text of the cases a search found. The composer
   * draws it as a smaller connector piece and suggests it between two blocks
   * that cannot connect directly.
   */
  role?: "adapter";

  /**
   * Who this module is for. Absent means everybody.
   *
   * The workspace reads it to decide which of a task's steps to offer: an
   * annotator is given the document to work on, whoever set the task up also
   * gets the agreement figures over everyone's work.
   *
   * This decides what is *shown*. What can be reached is decided by the
   * platform's routes, which check the signed-in person's role themselves
   * when the platform asks people to sign in.
   */
  requiredRole?: string;
}

/**
 * Whether somebody in `role` may use this module.
 *
 * Ranked rather than matched exactly, so a manifest asking for `editor` does
 * not have to also list `admin` — and so adding a role between them later is a
 * change in one place.
 */
export function allowsRole(m: Manifest, role: string): boolean {
  return !m.requiredRole || roleAtLeast(role, m.requiredRole);
}

/** Whether `role` carries at least the rights of `minimum`. Unknown roles rank lowest. */
export function roleAtLeast(role: string, minimum: string): boolean {
  const rank: Record<string, number> = { annotator: 0, editor: 1, admin: 2 };
  return (rank[role] ?? 0) >= (rank[minimum] ?? 0);
}

/** Whether the module belongs in the given kind of export. */
export function supportsKind(m: Manifest, kind: Kind): boolean {
  return worksIn(m.worksIn, kind);
}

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
