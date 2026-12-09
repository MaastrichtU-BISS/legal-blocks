// The ML service lists some task types twice under different names: the same
// training, the same models. Offering both makes people choose between two
// things that are one. Each of these is kept out in favour of the one named.

import type { TaskType } from "../api";

const SAME_AS: Record<string, string> = {
  document_classification: "classification",
  judgment_prediction: "classification",
  named_entity_recognition: "ner",
};

/** The service's task types, each training offered once. */
export function distinctTaskTypes(types: TaskType[]): TaskType[] {
  const offered = new Set(types.map((t) => t.value));
  return types.filter((t) => !(SAME_AS[t.value] && offered.has(SAME_AS[t.value]!)));
}
