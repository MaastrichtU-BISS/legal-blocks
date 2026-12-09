// What each annotator made of each document in a task.
//
// The agreement service gets annotations without saying who finished; turning
// a task into training data needs that, because an annotator who opened a
// document and marked nothing has either not got to it yet or decided there
// is nothing to mark, and only the assignment's status tells which.

import type { Handle } from "../db.js";
import { documentTags, spans } from "../assignments/index.js";
import { taskDocuments } from "./agreement.js";
import { task } from "./sync.js";

export interface Span {
  start: number;
  end: number;
  label: string;
  text: string;
}

export interface Reading {
  user_id: number;
  annotator: string;
  done: boolean;
  /** Whole-document labels, in a document task. */
  labels: string[];
  /** Marked stretches, in a span task. */
  spans: Span[];
}

export interface DocumentReadings {
  name: string;
  full_text: string;
  readings: Reading[];
}

export interface TaskReadings {
  task_id: number;
  name: string;
  /** "document", or the granularity spans were marked at. */
  annotation_level: string;
  documents: DocumentReadings[];
}

export function taskReadings(db: Handle, taskId: number): TaskReadings {
  const t = task(db, taskId);
  const byDocument = t.annotation_level === "document";
  const assignmentsOf = db.prepare(
    `SELECT a.id, a.user_id, a.status, COALESCE(NULLIF(u.email, ''), u.name) AS annotator
     FROM assignments a JOIN users u ON u.id = a.user_id
     WHERE a.task_id = ? AND a.document_id = ? ORDER BY a.user_id`,
  );

  return {
    task_id: taskId,
    name: t.name,
    annotation_level: t.annotation_level,
    documents: taskDocuments(db, taskId).map((doc) => ({
      name: doc.name,
      full_text: doc.full_text,
      readings: (
        assignmentsOf.all(taskId, doc.id) as { id: number; user_id: number; status: string; annotator: string }[]
      ).map((a) => ({
        user_id: a.user_id,
        annotator: a.annotator,
        done: a.status === "done",
        labels: byDocument ? documentTags(db, a.id).map((tag) => tag.label) : [],
        spans: byDocument
          ? []
          : spans(db, a.id).map((s) => ({ start: s.start, end: s.end, label: s.label, text: s.text })),
      })),
    })),
  };
}
