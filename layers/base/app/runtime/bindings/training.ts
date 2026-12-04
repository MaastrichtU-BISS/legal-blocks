// Get annotations reads the person's tasks and documents and writes training
// tables to the ML service, all through the platform's own named operations,
// so it needs nothing handed to it.
//
// Workspace only: tasks, documents and training data are all stored.

import type { KindBindings } from "./types";

export const TrainingSource: KindBindings = {
  workspace: {
    async props() {
      return {};
    },
    async output() {
      throw new Error("training data goes to the ML service, which Train models reads");
    },
  },
};
