// The settings a block asks for, which the composer renders as a form and
// writes into the node's config in pipeline.json.

/**
 * One setting the composer renders as a form control and writes into the
 * node's config in pipeline.json.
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
