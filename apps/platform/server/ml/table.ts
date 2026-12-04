// A Documents dataset as the table the ML service trains on.
//
// One row per document: its text, then the columns it was imported with (a
// label, a summary), in the order they first appear. A document imported from
// a file rather than a table has only its text, which is enough for topic
// modelling and clustering; a classification needs its label column.

import type { DocumentRow } from "@legal-blocks/db";

function cell(value: unknown): string {
  const text = value === undefined || value === null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A table as CSV: a header row, then one line per row, empty where a row has no value. */
export function csvOf(columns: string[], rows: Record<string, unknown>[]): string {
  const lines = [columns.map(cell).join(",")];
  for (const row of rows) lines.push(columns.map((c) => cell(row[c])).join(","));
  return lines.join("\n") + "\n";
}

/**
 * `mapping`, when given, names the training table's columns and where each
 * comes from: { text: "body", label: "kind" } trains on the body column as
 * text and the kind column as label. Without it, every column as imported.
 */
export function documentsToCsv(
  rows: DocumentRow[],
  mapping?: Record<string, string>,
): { csv: string; columns: string[] } {
  const extra: string[] = [];
  for (const row of rows) {
    const fields = (row.metadata?.["fields"] ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(fields)) {
      if (key.toLowerCase() !== "text" && !extra.includes(key)) extra.push(key);
    }
  }
  const columns = ["text", ...extra];
  const table = rows.map((row) => ({ ...((row.metadata?.["fields"] ?? {}) as Record<string, unknown>), text: row.full_text }));
  if (!mapping) return { csv: csvOf(columns, table), columns };
  const named = Object.keys(mapping);
  const mapped = table.map((row) => Object.fromEntries(named.map((to) => [to, row[mapping[to]!]])));
  return { csv: csvOf(named, mapped), columns: named };
}
