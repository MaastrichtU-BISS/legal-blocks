import { taskReadings } from "@legal-blocks/db";
import { labelsFromTask, type LabelRule } from "../../../../ml/labels-from-task";
import { csvOf } from "../../../../ml/table";

const RULE_NAMES = { majority: "majority vote", agreement: "full agreement" } as const;

/**
 * Sends a task's annotations to the ML service as a training set: a document
 * task as text classification, a span task as entity recognition. Which label
 * counts when annotators differ is the rule the person chose. Answers with how
 * many documents were left out, and why.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ task_id?: number; rule?: string; annotator_id?: number }>(event);
  const id = Number(body?.task_id);
  if (!Number.isInteger(id) || id <= 0) throw fail(event, 400, "say which task to train on");
  requireTaskEditor(event, id);

  const readings = taskReadings(requireDb(event), id);
  const annotators = new Map(readings.documents.flatMap((d) => d.readings.map((r) => [r.user_id, r.annotator])));
  const choice = ruleFrom(body ?? {});
  if (!choice) throw fail(event, 400, "choose how to settle disagreements: majority, agreement, or one annotator");
  if (choice.rule === "annotator" && !annotators.has(choice.userId)) {
    throw fail(event, 400, "that person is not an annotator on this task");
  }
  const ruleName = choice.rule === "annotator" ? annotators.get(choice.userId)! : RULE_NAMES[choice.rule];

  const table = labelsFromTask(readings, choice);
  if (!table.rows.length) {
    const why = Object.keys(table.skipped).join("; ") || "the task has no documents";
    throw fail(event, 400, `nothing to train on under this rule: ${why}`);
  }

  const dataset = await sendTrainingTable(event, {
    name: `${readings.name} (${ruleName})`,
    source: `task #${id}, ${choice.rule === "annotator" ? `annotator #${choice.userId}` : ruleName}`,
    csv: csvOf(table.columns, table.rows),
    taskType: table.kind,
  });
  return { dataset, kept: table.rows.length, skipped: table.skipped };
});

function ruleFrom(body: { rule?: string; annotator_id?: number }): LabelRule | undefined {
  if (body.rule === "majority" || body.rule === "agreement") return { rule: body.rule };
  const userId = Number(body.annotator_id);
  if (body.rule === "annotator" && Number.isInteger(userId)) return { rule: "annotator", userId };
  return undefined;
}
