// The Models tab: the signed-in person's models. "Train a model" opens the
// workbench straight at its wizard; opening a row opens that model's page.

import type { Row, WorkspaceTab } from "vue-legal-workspace";
import { getMlModels, type MlModelSummary } from "../api";

export function modelsTab(blocked?: string): WorkspaceTab {
  return {
    id: "models",
    label: "Models",
    columns: [
      { key: "name", label: "Name" },
      { key: "model_type", label: "Type" },
      { key: "status", label: "Status" },
      { key: "accuracy", label: "Accuracy", align: "end" },
    ],
    list: getMlModels as WorkspaceTab["list"],
    createLabel: "Train a model",
    createTitle: "Train a model",
    createBlocked: blocked,
    openable: true,
    openLabel: "Open",
    empty: "No models yet. Train one on what is in Training data.",
  };
}

export function accuracy(row: Row): string {
  const value = (row as MlModelSummary).metrics?.accuracy;
  return typeof value === "number" ? `${Math.round(value * 100)}%` : "–";
}
