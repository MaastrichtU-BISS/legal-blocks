// vue-iaa-metrics, over the task that is open. A report is computed on demand
// and downloaded, never handed on, so the task is what its output carries.

import { createMetricsSource, loadMetricsTask } from "../../sources/metrics";
import type { Binding, TaskValue } from "./types";
import { requireTask } from "./values";

export const MetricsSource: Binding = {
  async props(ctx) {
    const taskId = requireTask(ctx);
    const task = await loadMetricsTask(taskId);
    return {
      source: createMetricsSource(taskId, task),
      reportFilename: `${task.name || "iaa"}-report.zip`,
    };
  },
  async output(ctx): Promise<TaskValue> {
    return { kind: "task", taskId: requireTask(ctx) };
  },
};
