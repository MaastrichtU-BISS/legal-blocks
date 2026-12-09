// Get annotations reads the person's tasks and documents and writes training
// tables to the ML service, all through the platform's own named operations,
// so it needs nothing handed to it but which of the two to offer: tasks when
// an annotation block is linked in, documents when a documents block is. Once
// a table is made the window closes, and the Training data tab lists it.

import type { Binding } from "./types";

export const TrainingSource: Binding = {
  async props(ctx) {
    return {
      fromTasks: ctx.arriving.includes("annotated-task@1"),
      fromDocuments: ctx.arriving.some((t) => t === "corpus@1" || t === "document-set@1"),
      onSent: () => ctx.finished?.(),
    };
  },
  async output() {
    throw new Error("training data goes to the ML service, which Train models reads");
  },
};
