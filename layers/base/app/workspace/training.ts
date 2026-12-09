// The Training data tab: the tables Get annotations made, which Train models
// offers when someone creates a model. "Get annotations" opens the module.

import type { WorkspaceTab } from "vue-legal-workspace";
import type { TrainingSet } from "../api";

export function trainingTab(list: () => Promise<TrainingSet[]>, blocked?: string): WorkspaceTab {
  return {
    id: "training",
    label: "Training data",
    columns: [
      { key: "name", label: "Name" },
      { key: "task_type", label: "Learns" },
      { key: "row_count", label: "Rows", align: "end" },
    ],
    list: list as WorkspaceTab["list"],
    createLabel: "Get annotations",
    createTitle: "Get annotations",
    createBlocked: blocked,
    empty: "No training data yet. Get annotations from an annotation task, or from documents such as a CSV.",
  };
}
