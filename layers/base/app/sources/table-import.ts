// Importing a table: a CSV becomes one document per row.
//
// The import component reads one file into one document, so this works in
// two halves. The reader checks the file is a table and keeps its columns and
// rows; the preparation step, which runs over everything read, asks which
// column holds each row's full text (a column named "text" is offered first)
// and replaces that one document with a document per row. The other columns
// (a label, a summary) travel with each row as metadata, which is what
// training reads.

import { askTextColumn, type ColumnQuestion } from "./columnPrompt";
import { parseCsv, textColumn } from "./csv";

export interface ImportedDocument {
  name: string;
  source: string;
  full_text: string;
  metadata?: Record<string, unknown>;
}

const ROWS = "tableRows";
const COLUMNS = "tableColumns";

interface Table {
  [COLUMNS]: string[];
  [ROWS]: Record<string, string>[];
}

export const csvReader = {
  extensions: [".csv"],
  label: "CSV (one document per row; you choose the column with the text)",
  async read(file: File): Promise<{ text: string; metadata: Record<string, unknown> }> {
    const table = parseCsv(await file.text());
    if (!table.columns.length || !table.rows.length) throw new Error("this table has no rows");
    return {
      text: `${table.rows.length} rows`,
      metadata: { [COLUMNS]: table.columns, [ROWS]: table.rows } satisfies Table,
    };
  },
};

/** The column whose values run longest in the first rows: most likely the document. */
function longest(columns: string[], rows: Record<string, string>[]): string {
  const sample = rows.slice(0, 20);
  const length = (c: string) => sample.reduce((n, r) => n + (r[c] ?? "").length, 0);
  return columns.reduce((best, c) => (length(c) > length(best) ? c : best), columns[0]!);
}

function withoutColumn(row: Record<string, string>, column: string): Record<string, string> {
  const { [column]: _text, ...rest } = row;
  return rest;
}

/**
 * Replaces each table read by csvReader with one document per row, its full
 * text from the column the person chooses (`choose`, which asks them by
 * default). Rows with nothing in that column are left out.
 */
export async function expandTables(
  documents: ImportedDocument[],
  choose: (q: ColumnQuestion) => Promise<string> = askTextColumn,
): Promise<ImportedDocument[]> {
  const out: ImportedDocument[] = [];
  for (const doc of documents) {
    const columns = doc.metadata?.[COLUMNS] as string[] | undefined;
    const rows = doc.metadata?.[ROWS] as Record<string, string>[] | undefined;
    if (!columns || !rows) {
      out.push(doc);
      continue;
    }
    const column = await choose({
      file: doc.name,
      columns,
      preset: textColumn(columns) ?? longest(columns, rows),
      sample: rows[0] ?? {},
    });
    const kept = rows.filter((r) => (r[column] ?? "").trim() !== "");
    if (!kept.length) throw new Error(`${doc.name} has no rows with text in its ${column} column`);
    const width = String(kept.length).length;
    kept.forEach((row, i) =>
      out.push({
        name: `${doc.name} row ${String(i + 1).padStart(width, "0")}`,
        source: doc.source,
        full_text: row[column]!,
        metadata: { fields: withoutColumn(row, column) },
      }),
    );
  }
  return out;
}
