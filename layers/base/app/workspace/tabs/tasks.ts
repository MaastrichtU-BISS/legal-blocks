// The Tasks tab: the tasks a person made or was given. Opening one shows
// what that person can do with it (see OpenTask).

import { getTasks, removeTask, type TaskSummary } from "../../api";
import { withRemoval } from "./removal";
import type { Tab } from "./tab";

/**
 * @param me who is looking: annotators see the tasks they were given, but
 *   only whoever made one removes it.
 */
export function tasksTab(blocked: string | undefined, me: () => number | undefined): Tab {
  return withRemoval<TaskSummary>(
    {
      id: "tasks",
      label: "Tasks",
      columns: [
        { key: "name", label: "Name" },
        { key: "dataset_name", label: "Documents" },
        { key: "labelset_name", label: "Labels" },
        { key: "annotation_level", label: "By" },
        { key: "annotators", label: "Annotators", align: "end" },
        { key: "progress", label: "Progress", align: "end" },
      ],
      list: getTasks,
      createLabel: "New task",
      createTitle: "New task",
      createBlocked: blocked,
      openable: true,
      openLabel: "See",
      empty: "No tasks yet. Make one and give it to somebody, or wait to be given one.",
    },
    {
      name: (t) => t.name,
      allowed: (t) => me() === undefined || me() === t.user_id,
      consequence: () => "everyone's annotations in it",
      remove: (t) => removeTask(t.id),
    },
  );
}

export function progress(t: TaskSummary): string {
  if (t.total === 0) return "no documents";
  if (t.done === t.total) return "complete";
  return `${t.done} of ${t.total}`;
}
