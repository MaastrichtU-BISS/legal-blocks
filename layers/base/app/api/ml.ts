// The signed-in person's models and training sets, for the workspace's lists.
// Everything else about them is the ML workbench's, through its own adapter.

import { json, post, remove } from "./http";

export interface MlModelSummary {
  id: string;
  name: string;
  model_type: string;
  status: string;
  metrics?: { accuracy?: number } | null;
}

export async function getMlModels(): Promise<MlModelSummary[]> {
  const body = await json<{ models: MlModelSummary[] }>(
    await fetch("/api/services/ml/models/"),
    "loading your models",
  );
  return body.models;
}

export async function removeMlModel(id: string): Promise<void> {
  return remove(`/api/services/ml/models/${encodeURIComponent(id)}`, "removing the model");
}

/** The service deletes the models trained on it with it. */
export async function removeTrainingSet(id: string): Promise<void> {
  return remove(`/api/services/ml/datasets/${encodeURIComponent(id)}`, "removing the training set");
}

/** An annotation task this person made, as something to train on. */
export interface TrainableTask {
  id: number;
  name: string;
  annotation_level: string;
  annotators: { id: number; name: string }[];
  documents: number;
  done: number;
  total: number;
}

export type LabelRule = "majority" | "agreement" | "annotator";

export interface SentTask {
  dataset: { id: string; name: string };
  kept: number;
  /** Why documents were left out, counted. */
  skipped: Record<string, number>;
}

export async function getTrainableTasks(): Promise<TrainableTask[]> {
  return json(await fetch("/api/services/ml/tasks"), "loading your tasks");
}

export async function trainOnTask(taskId: number, rule: LabelRule, annotatorId?: number): Promise<SentTask> {
  return post(
    "/api/services/ml/datasets/from-task",
    { task_id: taskId, rule, annotator_id: annotatorId },
    "sending the task to training",
  );
}

/** A Documents dataset as a training table: its rows and the columns it has. */
export interface DocumentTable {
  id: number;
  name: string;
  rows: number;
  columns: string[];
}

export interface TaskType {
  value: string;
  label: string;
  summary?: string;
  required_columns?: string[];
}

/** A table the ML service holds, ready to train a model on. */
export interface TrainingSet {
  id: string;
  name: string;
  task_type: string;
  row_count?: number;
}

export async function getDocumentTables(): Promise<DocumentTable[]> {
  return json(await fetch("/api/services/ml/documents"), "loading your documents");
}

export async function getTaskTypes(): Promise<TaskType[]> {
  const body = await json<{ task_types: TaskType[] }>(
    await fetch("/api/services/ml/datasets/task-types"),
    "loading what a model can learn",
  );
  return body.task_types;
}

export async function getTrainingSets(): Promise<TrainingSet[]> {
  const body = await json<{ datasets: TrainingSet[] }>(
    await fetch("/api/services/ml/datasets/"),
    "loading your training data",
  );
  return body.datasets;
}

/** Sends documents to training: `columns` maps the table's columns to the documents' own. */
export async function trainOnDocuments(
  datasetId: number,
  taskType: string,
  columns: Record<string, string>,
): Promise<{ dataset: TrainingSet }> {
  return post(
    "/api/services/ml/datasets/from-documents",
    { dataset_id: datasetId, task_type: taskType, columns },
    "sending the documents to training",
  );
}
