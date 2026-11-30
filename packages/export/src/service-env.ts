// Settings a module hands to one of its services as environment variables.
//
// A config field with `serviceEnv` is not the page's business: where the ML
// service publishes to, say. Its value (or default) goes into that service's
// environment in the compose file, and nowhere else.

import type { Pipeline, Registry } from "@legal-blocks/manifest";

export function serviceEnv(pipeline: Pipeline, registry: Registry, service: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const node of pipeline.nodes) {
    for (const field of registry.modules[node.module]?.config ?? []) {
      if (field.serviceEnv?.service !== service) continue;
      const value = node.config?.[field.key] ?? field.default;
      if (value === undefined || value === null || String(value).trim() === "") continue;
      env[field.serviceEnv.name] = String(value).trim();
    }
  }
  return env;
}
