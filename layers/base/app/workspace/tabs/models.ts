// The Models tab: the signed-in person's models. "Train a model" opens the
// workbench straight at its wizard; opening a row opens that model's page.

import { getMlModels, removeMlModel, type MlModelSummary } from "../../api";
import { withRemoval } from "./removal";
import type { Tab } from "./tab";

export function modelsTab(blocked?: string): Tab {
  return withRemoval<MlModelSummary>(
    {
      id: "models",
      label: "Models",
      columns: [
        { key: "name", label: "Name" },
        { key: "model_type", label: "Type" },
        { key: "status", label: "Status" },
        { key: "accuracy", label: "Accuracy", align: "end" },
      ],
      list: getMlModels,
      createLabel: "Train a model",
      createTitle: "Train a model",
      createBlocked: blocked,
      openable: true,
      openLabel: "Open",
      empty: "No models yet. Train one on what is in Training data.",
    },
    {
      name: (m) => m.name,
      remove: (m) => removeMlModel(m.id),
    },
  );
}

export function accuracy(m: MlModelSummary): string {
  const value = m.metrics?.accuracy;
  return typeof value === "number" ? `${Math.round(value * 100)}%` : "–";
}
