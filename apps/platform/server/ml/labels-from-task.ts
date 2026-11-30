// A task's annotations as training rows, under the rule the person chose.
//
// A document task becomes text classification (one label per text); a span
// task becomes entity recognition (the marked stretches of each text).
//
// Who counts: an annotator who finished the document, or marked something on
// it. One who opened it and marked nothing without finishing has not answered
// yet; one who finished with nothing marked has answered "nothing here".

import type { DocumentReadings, Reading, Span, TaskReadings } from "@legal-blocks/db";

export type LabelRule =
  | { rule: "majority" }
  | { rule: "agreement" }
  | { rule: "annotator"; userId: number };

export type TrainingKind = "classification" | "ner";

export interface TrainingRows {
  kind: TrainingKind;
  columns: string[];
  rows: Record<string, string>[];
  /** Why each left-out document was left out, counted. */
  skipped: Record<string, number>;
}

export const SKIPPED = {
  unanswered: "nobody has annotated it yet",
  severalLabels: "an annotator gave it more than one label",
  tie: "the vote was a tie",
  disagree: "the annotators disagree",
  notTheirs: "the chosen annotator has not annotated it",
} as const;

type Outcome<T> = { keep: T } | { skip: string };

function answered(r: Reading): boolean {
  return r.done || r.labels.length > 0 || r.spans.length > 0;
}

/** The one label an annotator gave, or why there is not one. */
function onlyLabel(r: Reading): Outcome<string> {
  if (r.labels.length === 1) return { keep: r.labels[0]! };
  return { skip: r.labels.length === 0 ? SKIPPED.unanswered : SKIPPED.severalLabels };
}

function labelOf(doc: DocumentReadings, choice: LabelRule): Outcome<string> {
  const counted = doc.readings.filter(answered);
  if (choice.rule === "annotator") {
    const theirs = counted.find((r) => r.user_id === choice.userId);
    return theirs ? onlyLabel(theirs) : { skip: SKIPPED.notTheirs };
  }
  if (!counted.length) return { skip: SKIPPED.unanswered };
  const answers = counted.map(onlyLabel);
  const given = answers.filter((a): a is { keep: string } => "keep" in a).map((a) => a.keep);
  if (!given.length) return answers[0] as { skip: string };

  if (choice.rule === "agreement") {
    if (given.length < counted.length) return { skip: SKIPPED.severalLabels };
    return given.every((l) => l === given[0]) ? { keep: given[0]! } : { skip: SKIPPED.disagree };
  }

  const votes = new Map<string, number>();
  for (const l of given) votes.set(l, (votes.get(l) ?? 0) + 1);
  const ranked = [...votes].sort((a, b) => b[1] - a[1]);
  if (ranked.length > 1 && ranked[0]![1] === ranked[1]![1]) return { skip: SKIPPED.tie };
  return { keep: ranked[0]![0] };
}

const spanKey = (s: Span) => `${s.start}:${s.end}:${s.label}`;

function entitiesOf(doc: DocumentReadings, choice: LabelRule): Outcome<Span[]> {
  const counted = doc.readings.filter(answered);
  if (choice.rule === "annotator") {
    const theirs = counted.find((r) => r.user_id === choice.userId);
    return theirs ? { keep: theirs.spans } : { skip: SKIPPED.notTheirs };
  }
  if (!counted.length) return { skip: SKIPPED.unanswered };

  if (choice.rule === "agreement") {
    const sets = counted.map((r) => r.spans.map(spanKey).sort().join("|"));
    return sets.every((s) => s === sets[0]) ? { keep: counted[0]!.spans } : { skip: SKIPPED.disagree };
  }

  // A stretch is kept when more than half of those who answered marked
  // exactly it: same start, same end, same label.
  const marked = new Map<string, { span: Span; count: number }>();
  for (const r of counted) {
    for (const s of new Map(r.spans.map((x) => [spanKey(x), x])).values()) {
      const seen = marked.get(spanKey(s));
      marked.set(spanKey(s), { span: s, count: (seen?.count ?? 0) + 1 });
    }
  }
  return {
    keep: [...marked.values()]
      .filter((m) => m.count * 2 > counted.length)
      .map((m) => m.span)
      .sort((a, b) => a.start - b.start || a.end - b.end),
  };
}

export function labelsFromTask(task: TaskReadings, choice: LabelRule): TrainingRows {
  const kind: TrainingKind = task.annotation_level === "document" ? "classification" : "ner";
  const rows: Record<string, string>[] = [];
  const skipped: Record<string, number> = {};

  for (const doc of task.documents) {
    const outcome = kind === "classification" ? labelOf(doc, choice) : entitiesOf(doc, choice);
    if ("skip" in outcome) {
      skipped[outcome.skip] = (skipped[outcome.skip] ?? 0) + 1;
    } else if (typeof outcome.keep === "string") {
      rows.push({ text: doc.full_text, label: outcome.keep });
    } else {
      const entities = outcome.keep.map((s) => ({ text: s.text, start: s.start, end: s.end, type: s.label }));
      rows.push({ text: doc.full_text, entities: JSON.stringify(entities) });
    }
  }

  return { kind, columns: kind === "classification" ? ["text", "label"] : ["text", "entities"], rows, skipped };
}
