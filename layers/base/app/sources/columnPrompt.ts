// Asking which column of a table holds each row's full text.
//
// Importing a CSV makes one document per row, and only the person knows which
// column is the document. The import pauses on this question; the platform
// shows it (ColumnPrompt) and the import goes on with the answer. One question
// at a time.

import { ref } from "vue";

export interface ColumnQuestion {
  file: string;
  columns: string[];
  /** Chosen to begin with: a column named "text", else the one with the longest values. */
  preset: string;
  /** The first row, to show what each column holds. */
  sample: Record<string, string>;
}

interface Pending extends ColumnQuestion {
  answer: (column: string) => void;
  cancel: () => void;
}

export const columnQuestion = ref<Pending | null>(null);

/** Resolves with the chosen column; rejects when the person cancels. */
export function askTextColumn(question: ColumnQuestion): Promise<string> {
  return new Promise((resolve, reject) => {
    columnQuestion.value = {
      ...question,
      answer: (column) => {
        columnQuestion.value = null;
        resolve(column);
      },
      cancel: () => {
        columnQuestion.value = null;
        reject(new Error(`importing ${question.file} was cancelled`));
      },
    };
  });
}
