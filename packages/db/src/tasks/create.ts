// Making a task: a dataset and a labelset, handed to some people.

import type { Handle } from "../db.js";
import { transaction } from "../db.js";
import { usersByEmail } from "../users.js";

/** What somebody fills in on the "new task" form. */
export interface TaskSpec {
  name: string;
  desc?: string;
  dataset_id: number;
  labelset_id: number;
  annotation_level?: string;
  ann_guidelines?: string;
  /**
   * Email addresses. They need not belong to anyone who has used this platform
   * before — see usersByEmail.
   */
  annotators: string[];
}

/**
 * Makes a task over a dataset with a labelset, and gives every named annotator
 * every document in the dataset.
 *
 * Every annotator sees every document, which is the simplest scheme that still
 * produces the overlap agreement metrics need. Anything more selective —
 * splitting a corpus between people, overlapping only a sample — is a
 * scheduling decision that deserves its own screen rather than a hidden rule.
 */
export function createTask(db: Handle, ownerId: number, spec: TaskSpec): number {
  if (!spec.dataset_id) throw new Error("a task needs a dataset");
  if (!spec.labelset_id) throw new Error("a task needs a labelset");

  const annotators = usersByEmail(db, spec.annotators);
  if (annotators.length === 0) {
    throw new Error("a task needs at least one annotator's email address");
  }

  const level = spec.annotation_level || "word";

  return transaction(db, () => {
    const res = db
      .prepare(
        `INSERT INTO tasks (user_id, dataset_id, labelset_id, name, "desc", ann_guidelines, annotation_level)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        ownerId,
        spec.dataset_id,
        spec.labelset_id,
        spec.name.trim(),
        spec.desc ?? "",
        spec.ann_guidelines ?? "",
        level,
      );
    const taskId = Number(res.lastInsertRowid);

    const docIds = db
      .prepare(`SELECT id FROM documents WHERE dataset_id = ? ORDER BY name`)
      .all(spec.dataset_id)
      .map((r) => (r as { id: number }).id);
    if (docIds.length === 0) throw new Error("that dataset has no documents yet");

    const assign = db.prepare(
      `INSERT INTO assignments (user_id, document_id, task_id, "order") VALUES (?, ?, ?, ?)`,
    );
    for (const u of annotators) {
      docIds.forEach((docId, i) => assign.run(u.id, docId, taskId, i + 1));
    }

    return taskId;
  });
}
