// Get annotations reads the person's tasks and documents and writes training
// tables to the ML service, all through the platform's own named operations,
// so it needs nothing handed to it.

import type { Binding } from "./types";

export const TrainingSource: Binding = {
  async props() {
    return {};
  },
  async output() {
    throw new Error("training data goes to the ML service, which Train models reads");
  },
};
