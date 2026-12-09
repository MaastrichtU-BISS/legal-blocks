// The task list: every task with enough detail to show a row.

import type { Handle } from "../db.js";
import type { User } from "../model.js";

/** One row of the tasks tab. */
export interface TaskSummary {
  id: number;
  /** Who made it, and so who edits it. */
  user_id: number;
  name: string;
  desc: string;
  annotation_level: string;
  dataset_id: number;
  dataset_name: string;
  labelset_id: number;
  labelset_name: string;
  annotators: User[];
  documents: number;
  /** Assignments touched at all, over assignments in total. */
  done: number;
  total: number;
}

/** Every task with enough detail to show a row, newest first. */
export function tasks(db: Handle): TaskSummary[] {
  const rows = db
    .prepare(
      `SELECT t.id, t.user_id, t.name, t."desc", t.annotation_level,
              COALESCE(t.dataset_id, 0) AS dataset_id, COALESCE(ds.name, '') AS dataset_name,
              COALESCE(t.labelset_id, 0) AS labelset_id, COALESCE(l.name, '') AS labelset_name,
              (SELECT COUNT(DISTINCT a.document_id) FROM assignments a WHERE a.task_id = t.id) AS documents,
              (SELECT COUNT(*) FROM assignments a WHERE a.task_id = t.id) AS total,
              (SELECT COUNT(*) FROM assignments a
                 WHERE a.task_id = t.id
                   AND (EXISTS (SELECT 1 FROM span_annotations s WHERE s.assignment_id = a.id)
                     OR EXISTS (SELECT 1 FROM document_annotations da WHERE da.assignment_id = a.id))) AS done
       FROM tasks t
       LEFT JOIN datasets ds ON ds.id = t.dataset_id
       LEFT JOIN labelsets l ON l.id = t.labelset_id
       ORDER BY t.id DESC`,
    )
    .all() as Omit<TaskSummary, "annotators">[];

  // Annotators per task, in one pass rather than a query each.
  const people = db
    .prepare(
      `SELECT DISTINCT a.task_id, u.id, u.name, COALESCE(u.email, '') AS email, u.role
       FROM assignments a JOIN users u ON u.id = a.user_id
       ORDER BY a.task_id, u.id`,
    )
    .all() as (User & { task_id: number })[];

  const byTask = new Map<number, User[]>();
  for (const p of people) {
    const list = byTask.get(p.task_id) ?? [];
    list.push({ id: p.id, name: p.name, email: p.email, role: p.role });
    byTask.set(p.task_id, list);
  }

  return rows.map((r) => ({ ...r, annotators: byTask.get(r.id) ?? [] }));
}

/** Deletes a task with everyone's assignments and annotations in it. */
export function removeTask(db: Handle, taskId: number): void {
  db.prepare(`DELETE FROM tasks WHERE id = ?`).run(taskId);
}
