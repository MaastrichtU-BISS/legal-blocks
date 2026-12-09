// One queue position, read back: the document and everything on it, in the
// shape the annotation kit works in.

import type { Handle } from "../db.js";
import { NotFoundError } from "../db.js";
import type { Bundle, DocumentAnnotation, DocumentRelation, Relation, SpanAnnotation } from "../model.js";
import { parseList } from "../json.js";

/** One queue position: the document and everything on it. */
export function bundle(db: Handle, assignmentId: number): Bundle {
  const row = db
    .prepare(
      `SELECT d.id AS doc_id, d.name AS doc_name, d.full_text,
              a.id, a.user_id, a."order", a.status, a.confidence
       FROM assignments a JOIN documents d ON d.id = a.document_id
       WHERE a.id = ?`,
    )
    .get(assignmentId) as
    | {
        doc_id: number;
        doc_name: string;
        full_text: string;
        id: number;
        user_id: number;
        order: number;
        status: string;
        confidence: number;
      }
    | undefined;

  if (!row) throw new NotFoundError(`no assignment ${assignmentId}`);

  return {
    document: { id: row.doc_id, name: row.doc_name, full_text: row.full_text },
    assignment: {
      id: row.id,
      annotator: row.user_id,
      order: row.order,
      status: row.status,
      confidence: row.confidence,
      annotations: spans(db, assignmentId),
      document_annotations: documentTags(db, assignmentId),
      document_relations: documentRelations(db, assignmentId),
    },
  };
}

/**
 * One assignment's spans, with their relations nested.
 *
 * Relations are stored as rows but the annotation kit expects them under the
 * span that owns them.
 */
export function spans(db: Handle, assignmentId: number): SpanAnnotation[] {
  const rows = db
    .prepare(
      `SELECT id, label, "start", "end", text, confidence, metadata
       FROM span_annotations WHERE assignment_id = ? ORDER BY "start", id`,
    )
    .all(assignmentId) as Omit<SpanAnnotation, "relations">[];

  const out: SpanAnnotation[] = rows.map((r) => ({ ...r, relations: [] }));
  if (out.length === 0) return out;

  const byId = new Map(out.map((s, i) => [s.id, i]));
  const relRows = db
    .prepare(
      `SELECT r.from_span_id, r.to_span_id, r.direction, r.labels
       FROM span_relations r
       JOIN span_annotations s ON s.id = r.from_span_id
       WHERE s.assignment_id = ?`,
    )
    .all(assignmentId) as {
    from_span_id: number;
    to_span_id: number;
    direction: string;
    labels: string;
  }[];

  for (const r of relRows) {
    const i = byId.get(r.from_span_id);
    if (i === undefined) continue;
    const rel: Relation = { to: r.to_span_id, direction: r.direction, labels: parseList<string>(r.labels) };
    out[i]!.relations.push(rel);
  }
  return out;
}

export function documentTags(db: Handle, assignmentId: number): DocumentAnnotation[] {
  return db
    .prepare(
      `SELECT id, label, confidence FROM document_annotations
       WHERE assignment_id = ? ORDER BY id`,
    )
    .all(assignmentId) as DocumentAnnotation[];
}

/**
 * Resolves the stored assignment-to-assignment links back into the "target
 * document name" form the annotation kit works in.
 */
function documentRelations(db: Handle, assignmentId: number): DocumentRelation[] {
  const rows = db
    .prepare(
      `SELECT d.name, r.labels
       FROM document_relations r
       JOIN assignments a ON a.id = r.to_assignment_id
       JOIN documents d ON d.id = a.document_id
       WHERE r.from_assignment_id = ?`,
    )
    .all(assignmentId) as { name: string; labels: string }[];
  return rows.map((r) => ({ to: r.name, labels: parseList<string>(r.labels) }));
}

/**
 * Other assignments' relations pointing at this one's document — the read-only
 * "Linked by" view, computed rather than stored.
 */
export function incomingRelations(db: Handle, assignmentId: number): DocumentRelation[] {
  const rows = db
    .prepare(
      `SELECT d.name, r.labels
       FROM document_relations r
       JOIN assignments fa ON fa.id = r.from_assignment_id
       JOIN documents d ON d.id = fa.document_id
       WHERE r.to_assignment_id = ?`,
    )
    .all(assignmentId) as { name: string; labels: string }[];
  return rows.map((r) => ({ to: r.name, labels: parseList<string>(r.labels) }));
}
