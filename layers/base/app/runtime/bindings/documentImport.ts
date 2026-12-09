// Import documents (vue-legal-docs-import): files in, a stored dataset out.

import { createDataset, importFormats, parseDocument } from "../../api";
import { csvReader, expandTables, type ImportedDocument } from "../../sources/table-import";
import type { Binding, CorpusValue } from "./types";

export const DocumentImport: Binding = {
  async props(ctx) {
    return importProps(async (documents) => {
      await createDataset(ctx.datasetName ?? "Documents", documents);
      ctx.refresh();
    });
  },
  async output(): Promise<CorpusValue> {
    // Uploading makes a dataset that tasks are created against; the documents
    // do not travel to one fixed next block.
    return { kind: "documents", documents: [] };
  },
};

/**
 * The import component's props: one reader that sends every file to this
 * platform's parser.
 *
 * Including plain text, which the component could read by itself. Two reasons
 * it should not here. The parser normalises what it reads — LF line endings, no
 * byte order mark — and annotation offsets are character positions, so a .txt
 * read in the page would land differently from the same content inside a .docx
 * read on the server. And a file that cannot be read comes back with a reason
 * written in one place rather than two.
 */
async function importProps(
  keep: (documents: ImportedDocument[]) => Promise<void>,
): Promise<Record<string, unknown>> {
  const extensions = await importFormats();
  return {
    readers: [
      {
        extensions,
        label: describeFormats(extensions),
        read: (file: File) => parseDocument(file),
      },
      // A table is read in the page: it is already text, and it becomes many
      // documents rather than one. See sources/table-import.ts.
      csvReader,
    ],
    onPrepare: expandTables,
    onImport: keep,
  };
}

/** Names a set of extensions for the drop zone: "Text, PDF, Word or HTML". */
function describeFormats(extensions: string[]): string {
  const names = new Set<string>();
  for (const ext of extensions) {
    if ([".txt", ".text", ".md"].includes(ext)) names.add("Text");
    else if (ext === ".pdf") names.add("PDF");
    else if (ext === ".docx") names.add("Word");
    else if ([".html", ".htm", ".xhtml"].includes(ext)) names.add("HTML");
    else names.add(ext.replace(".", "").toUpperCase());
  }
  const list = [...names];
  if (list.length < 2) return list[0] ?? "No formats available";
  return `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
}
