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

import type { ModuleKind, Runtime } from "./kinds.js";
import type { ConfigField } from "./config.js";
import type { Port } from "./port.js";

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
   * Whether this module keeps its work in the platform's database. Absent (or
   * false) means it keeps nothing of its own.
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
