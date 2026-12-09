// An annotator's queue: their assignments for a task, worked in order.

import type { Handle } from "../db.js";
import type { QueueEntry } from "../model.js";

/** One user's assignments for a task, in queue order. */
export function queue(db: Handle, taskId: number, userId: number): QueueEntry[] {
  return db
    .prepare(
      `SELECT a.id AS assignment_id, d.name, a."order", a.status
       FROM assignments a JOIN documents d ON d.id = a.document_id
       WHERE a.task_id = ? AND a.user_id = ?
       ORDER BY a."order"`,
    )
    .all(taskId, userId) as QueueEntry[];
}

/**
 * Whether an earlier document in the same annotator's queue is not done yet.
 * A queue is worked in order, so document n opens only once n-1 is finished.
 */
export function assignmentLocked(db: Handle, assignmentId: number): boolean {
  return (
    db
      .prepare(
        `SELECT 1 FROM assignments a
           JOIN assignments earlier
             ON earlier.task_id = a.task_id AND earlier.user_id = a.user_id
            AND earlier."order" < a."order"
          WHERE a.id = ? AND earlier.status != 'done'
          LIMIT 1`,
      )
      .get(assignmentId) !== undefined
  );
}

/**
 * Whose assignment this is and who made its task, or undefined when there is
 * no such assignment.
 */
export function assignmentOwners(
  db: Handle,
  assignmentId: number,
): { annotator: number; editor: number } | undefined {
  return db
    .prepare(
      `SELECT a.user_id AS annotator, t.user_id AS editor
         FROM assignments a JOIN tasks t ON t.id = a.task_id
        WHERE a.id = ?`,
    )
    .get(assignmentId) as { annotator: number; editor: number } | undefined;
}
