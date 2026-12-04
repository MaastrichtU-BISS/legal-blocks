// What each data type carries, in words for the person composing.

const NOUNS: Record<string, string> = {
  "corpus@1": "documents",
  "document-set@1": "search results",
  "annotated-task@1": "annotated tasks",
  "training-set@1": "training data",
  "ml-artefacts@1": "datasets or models to publish",
};

/** What a port type carries, in words: "documents" for corpus@1. */
export function nounFor(type: string): string {
  return NOUNS[type] ?? type;
}
