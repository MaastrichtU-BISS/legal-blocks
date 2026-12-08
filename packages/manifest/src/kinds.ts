// The two axes a module is described on, kept apart because they are easy to
// confuse.

/**
 * What a module *is*. A "source" is a UI
 * module with no inputs — where documents come from.
 */
export type ModuleKind = "source" | "ui" | "service";

/**
 * How a module is executed, and the seam that keeps packaging swappable.
 *
 * "web" modules are Vue components in the frontend bundle. "node" modules are
 * server code the platform imports directly. "container" modules are separate
 * images the platform reverse-proxies to — declared so that adding a service
 * in another language is a manifest change plus a proxy, not a redesign.
 */
export type Runtime = "web" | "node" | "container";
