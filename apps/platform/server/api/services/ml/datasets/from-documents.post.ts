import { datasetRows, datasets } from "@legal-blocks/db";
import { documentsToCsv } from "../../../../ml/table";

/**
 * Sends one of this person's Documents datasets to the ML service, as the
 * table it trains on. This is how Train models gets its data: from Documents,
 * like Annotate, never from an upload of its own.
 *
 * `columns` says which of the documents' columns the training table's
 * columns come from, such as { text: "text", label: "kind" }; without it the
 * table has every column as imported. Sending the same table for the same
 * task again answers with the copy the service already has.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{
    dataset_id?: number;
    task_type?: string;
    name?: string;
    columns?: Record<string, string>;
  }>(event);
  const id = Number(body?.dataset_id);
  if (!Number.isInteger(id) || id <= 0) throw fail(event, 400, "say which documents to train on");
  const taskType = String(body?.task_type ?? "").trim();
  if (!/^[a-z_]{1,40}$/.test(taskType)) throw fail(event, 400, "choose what the model should learn to do");
  requireDatasetEditor(event, id);

  const db = requireDb(event);
  const rows = datasetRows(db, id);
  if (!rows.length) throw fail(event, 400, "these documents are empty");
  const name = String(body?.name ?? "").trim() || datasets(db).find((d) => d.id === id)!.name;
  const available = documentsToCsv(rows).columns;
  const mapping = columnsFrom(body?.columns, available);
  if (mapping === null) throw fail(event, 400, "choose columns these documents have");
  const { csv } = documentsToCsv(rows, mapping);

  return { dataset: await sendTrainingTable(event, { name, source: `Documents #${id}`, csv, taskType }) };
});

/** The column mapping, undefined when none was sent, null when it names columns the documents lack. */
function columnsFrom(sent: unknown, available: string[]): Record<string, string> | undefined | null {
  if (sent === undefined || sent === null) return undefined;
  if (typeof sent !== "object") return null;
  const entries = Object.entries(sent as Record<string, unknown>);
  const ok = entries.length > 0 && entries.every(
    ([to, from]) => /^[a-z_]{1,40}$/.test(to) && typeof from === "string" && available.includes(from),
  );
  return ok ? Object.fromEntries(entries as [string, string][]) : null;
}
