// The workspace's tabs, in the order the work goes: find or bring documents
// in, label them, train on them, publish what was trained. A tab is there
// only when a block in the design needs it.

import type { DatasetSummary, LabelsetSummary, TrainingSet } from "../../api";
import { rerunLabel, storesDocuments, type Design } from "../design";
import { annotationsBlocked, modelBlocked, taskBlocked, type Counts } from "./blocked";
import { documentsTab } from "./documents";
import { labelsetsTab } from "./labelsets";
import { modelsTab } from "./models";
import { publicationsTab } from "./publications";
import { searchesTab, searchesTabId } from "./searches";
import type { Tab } from "./tab";
import { tasksTab } from "./tasks";
import { trainingTab } from "./training";

/** What the tabs read from the workspace: its lists, and who is looking. */
export interface TabSources {
  listDatasets(): Promise<DatasetSummary[]>;
  listLabelsets(): Promise<LabelsetSummary[]>;
  listTrainingSets(): Promise<TrainingSet[]>;
  counts: Counts;
  me(): number | undefined;
}

export function workspaceTabs(d: Design, from: TabSources): Tab[] {
  // With more than one search, each tab is named after its block.
  const searchLabel = (k: Design["keepers"][number]) =>
    d.keepers.length > 1 ? k.node.label || k.manifest.name : "Searches";

  return [
    ...d.keepers.map((k) => searchesTab(k.node.id, searchLabel(k), rerunLabel(d, k.node.id))),
    ...(storesDocuments(d)
      ? [documentsTab(from.listDatasets, { imports: d.sources.length > 0, searches: d.keepers.length > 0 })]
      : []),
    ...(d.taskModules.length
      ? [labelsetsTab(from.listLabelsets), tasksTab(taskBlocked(from.counts), from.me)]
      : []),
    ...(d.trainingSources.length ? [trainingTab(from.listTrainingSets, annotationsBlocked(from.counts))] : []),
    ...(d.mlModules.length ? [modelsTab(modelBlocked(from.counts))] : []),
    ...(d.publishers.length ? [publicationsTab] : []),
  ];
}

/**
 * The tab a workspace opens on: its tasks when it has any, else its models,
 * so an ML classroom does not open on an empty Documents tab.
 */
export function firstTab(d: Design): string {
  if (d.taskModules.length) return "tasks";
  if (d.mlModules.length) return "models";
  if (d.keepers.length) return searchesTabId(d.keepers[0]!.node.id);
  return "datasets";
}
