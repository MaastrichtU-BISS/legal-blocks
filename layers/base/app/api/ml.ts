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
