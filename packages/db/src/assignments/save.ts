// Saving one queue position: everything on it, replaced at once.

import type { Handle } from "../db.js";
import { NotFoundError, transaction } from "../db.js";
import type { Assignment, DocumentAnnotation, DocumentRelation, SpanAnnotation } from "../model.js";

type Saved = Pick<Assignment, "status" | "confidence" | "annotations" | "document_annotations" | "document_relations">;

/**
 * Replaces one assignment's annotations with those given.
 *
 * Delete-then-insert rather than diffing: an assignment holds a handful of
 * spans, the whole thing arrives at once from a component that owns the edit,
 * and a diff would be more code with more ways to be subtly wrong. It runs in
 * one transaction, so a failure leaves the previous state untouched.
 */
export function saveAssignment(db: Handle, assignmentId: number, a: Saved): void {
  transaction(db, () => {
    const owner = db
      .prepare(`SELECT task_id, user_id FROM assignments WHERE id = ?`)
      .get(assignmentId) as { task_id: number; user_id: number } | undefined;
    if (!owner) throw new NotFoundError(`no assignment ${assignmentId}`);

    db.prepare(`UPDATE assignments SET status = ?, confidence = ? WHERE id = ?`).run(
      a.status,
      a.confidence,
      assignmentId,
    );
    replaceSpans(db, assignmentId, a.annotations ?? []);
    replaceTags(db, assignmentId, a.document_annotations ?? []);
    replaceDocumentRelations(db, assignmentId, owner, a.document_relations ?? []);
  });
}

/**
 * Spans and their relations. Relations name spans by the ids the client saw,
 * so each new row's id is remembered as it is inserted.
 */
function replaceSpans(db: Handle, assignmentId: number, spans: SpanAnnotation[]): void {
  db.prepare(`DELETE FROM span_annotations WHERE assignment_id = ?`).run(assignmentId);

  const insertSpan = db.prepare(
    `INSERT INTO span_annotations
       (assignment_id, label, "start", "end", text, confidence, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const newId = new Map<number, number>();
  for (const s of spans) {
    const res = insertSpan.run(assignmentId, s.label, s.start, s.end, s.text ?? "", s.confidence ?? 0, s.metadata ?? null);
    newId.set(s.id, Number(res.lastInsertRowid));
  }

  const insertRelation = db.prepare(
    `INSERT INTO span_relations (from_span_id, to_span_id, direction, labels) VALUES (?, ?, ?, ?)`,
  );
  for (const s of spans) {
    const from = newId.get(s.id);
    for (const rel of s.relations ?? []) {
      const to = newId.get(rel.to);
      // Points at a span that was deleted in this same save.
      if (from === undefined || to === undefined) continue;
      insertRelation.run(from, to, rel.direction || "bi", JSON.stringify(rel.labels ?? []));
    }
  }
}

/** Labels on the whole document. */
function replaceTags(db: Handle, assignmentId: number, tags: DocumentAnnotation[]): void {
  db.prepare(`DELETE FROM document_annotations WHERE assignment_id = ?`).run(assignmentId);
  const insert = db.prepare(`INSERT INTO document_annotations (assignment_id, label, confidence) VALUES (?, ?, ?)`);
  for (const t of tags) insert.run(assignmentId, t.label, t.confidence ?? 0);
}

/**
 * Links to other documents. They arrive naming a target document and are
 * stored as a link to that document's assignment, for the same person and task.
 */
function replaceDocumentRelations(
  db: Handle,
  assignmentId: number,
  owner: { task_id: number; user_id: number },
  relations: DocumentRelation[],
): void {
  db.prepare(`DELETE FROM document_relations WHERE from_assignment_id = ?`).run(assignmentId);

  const findTarget = db.prepare(
    `SELECT a.id FROM assignments a JOIN documents d ON d.id = a.document_id
     WHERE a.task_id = ? AND a.user_id = ? AND d.name = ?`,
  );
  const insert = db.prepare(
    `INSERT INTO document_relations (from_assignment_id, to_assignment_id, labels) VALUES (?, ?, ?)`,
  );
  for (const rel of relations) {
    const target = findTarget.get(owner.task_id, owner.user_id, rel.to) as { id: number } | undefined;
    // The named document is not in this person's queue: nothing to point at,
    // so the relation is dropped rather than invented.
    if (!target || target.id === assignmentId) continue;
    insert.run(assignmentId, target.id, JSON.stringify(rel.labels ?? []));
  }
}
