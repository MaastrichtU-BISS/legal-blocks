// The Training data tab: the tables Get annotations made, which Train models
// offers when someone creates a model. "Get annotations" opens the module.

import { removeTrainingSet, type TrainingSet } from "../../api";
import { withRemoval } from "./removal";
import type { Tab } from "./tab";

export function trainingTab(list: () => Promise<TrainingSet[]>, blocked?: string): Tab {
  return withRemoval<TrainingSet>(
    {
      id: "training",
      label: "Training data",
      columns: [
        { key: "name", label: "Name" },
        { key: "task_type", label: "Learns" },
        { key: "row_count", label: "Rows", align: "end" },
      ],
      list,
      createLabel: "Get annotations",
      createTitle: "Get annotations",
      createBlocked: blocked,
      empty: "No training data yet. Get annotations from an annotation task, or from documents such as a CSV.",
    },
    {
      name: (t) => t.name,
      // The ML service deletes them along with it.
      consequence: () => "the models trained on it",
      remove: (t) => removeTrainingSet(t.id),
    },
  );
}
