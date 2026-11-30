// Sending a table the platform built to the ML service as a training set.

import type { H3Event } from "h3";
import { findTrainingSet, trainingSetTag, type TrainingSet } from "../ml/training-set";

export interface TrainingTable {
  /** What the person sees it called. */
  name: string;
  /** Where it came from, such as "Documents #3". Part of how it is found again. */
  source: string;
  csv: string;
  taskType: string;
}

/** The service's training set for this table: the one it already has, or a new one. */
export async function sendTrainingTable(event: H3Event, table: TrainingTable): Promise<TrainingSet> {
  const tag = trainingSetTag(table.source, table.csv);
  const { datasets: sent } = await readFromMl<{ datasets?: TrainingSet[] }>(event, "/api/datasets/");
  const existing = findTrainingSet(sent ?? [], tag, table.taskType);
  if (existing) return existing;

  const form = new FormData();
  form.append("file", new Blob([table.csv], { type: "text/csv" }), `${table.name.replace(/[^\w.-]+/g, "_")}.csv`);
  form.append("name", table.name);
  form.append("description", tag);
  form.append("task_type", table.taskType);
  const { dataset } = await postFormToMl<{ dataset: TrainingSet }>(event, "/api/datasets/upload", form);
  return dataset;
}
