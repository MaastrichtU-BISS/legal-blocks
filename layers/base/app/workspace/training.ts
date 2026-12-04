// The Training data tab: the tables Get annotations made, which Train models
// offers when someone creates a model. "Get annotations" opens the module.

import type { WorkspaceTab } from "vue-legal-workspace";
import { getTrainingSets } from "../api";

export const trainingTab: WorkspaceTab = {
  id: "training",
  label: "Training data",
  columns: [
    { key: "name", label: "Name" },
    { key: "task_type", label: "Learns" },
    { key: "row_count", label: "Rows", align: "end" },
  ],
  list: getTrainingSets,
  createLabel: "Get annotations",
  createTitle: "Get annotations",
  empty: "No training data yet. Get annotations from an annotation task, or from documents such as a CSV.",
};
