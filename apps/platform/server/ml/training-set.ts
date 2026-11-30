// Which training set on the ML service came from what on the platform.
//
// The service keeps a copy of every table it is sent. Without a way to tell
// that a table is already there, choosing "Train on these" twice stores the
// same documents twice. The copy carries, in its description, where it came
// from (a Documents dataset, or a task under a rule) and a fingerprint of its
// content, so the same table for the same task is found again, and one with
// new rows or new annotations is not.

import { createHash } from "node:crypto";

export interface TrainingSet {
  id: string | number;
  description?: string | null;
  task_type?: string;
}

/** `source` names where it came from, such as "Documents #3" or "task #2, majority vote". */
export function trainingSetTag(source: string, csv: string): string {
  const fingerprint = createHash("sha256").update(csv).digest("hex").slice(0, 12);
  return `From ${source} · ${fingerprint}`;
}

export function findTrainingSet(sets: TrainingSet[], tag: string, taskType: string): TrainingSet | undefined {
  return sets.find((s) => s.description === tag && s.task_type === taskType);
}
