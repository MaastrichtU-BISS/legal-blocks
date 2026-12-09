import type { Manifest, Node, Port } from "@legal-blocks/manifest";

export * from "@legal-blocks/manifest";

export interface CorpusDocument {
  name: string;
  full_text: string;
}

export function inputPort(m: Manifest, name: string): Port | undefined {
  return m.inputs?.find((p) => p.name === name);
}

export function configWithDefaults(m: Manifest | undefined, node: Node): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of m?.config ?? []) {
    out[field.key] = node.config?.[field.key] ?? field.default;
  }
  return out;
}
