// The Labels tab: what annotators can apply. Only a platform with tasks has
// one, because a labelset with nothing to apply it to is furniture.

import { removeLabelset, type LabelsetSummary } from "../../api";
import { usedBy, withRemoval } from "./removal";
import type { Tab } from "./tab";

export function labelsetsTab(list: () => Promise<LabelsetSummary[]>): Tab {
  return withRemoval<LabelsetSummary>(
    {
      id: "labelsets",
      label: "Labels",
      columns: [
        { key: "name", label: "Name" },
        { key: "labels", label: "Labels" },
        { key: "task_count", label: "Tasks", align: "end" },
      ],
      list,
      createLabel: "New labelset",
      createTitle: "New labelset",
      empty: "No labelsets yet. A labelset is what annotators can apply.",
    },
    {
      name: (l) => l.name,
      blocked: (l) => usedBy(l.task_count, "these labels"),
      remove: (l) => removeLabelset(l.id),
    },
  );
}
