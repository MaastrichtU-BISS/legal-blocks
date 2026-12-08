// legal-annotation-kit, fed one person's queue in the task they opened.

import { createAnnotationSource } from "../../sources/annotation";
import { loadMetricsTask } from "../../sources/metrics";
import type { Binding, TaskValue } from "./types";
import { requireTask } from "./values";

export const AnnotationSource: Binding = {
  async props(ctx) {
    const taskId = requireTask(ctx);
    const [queue, task] = await Promise.all([
      createAnnotationSource(taskId, ctx.annotator),
      loadMetricsTask(taskId),
    ]);
    return {
      source: queue.source,
      labelset: task.labelset,
      annotationLevel: task.annotation_level,
      guidelinesUrl: task.ann_guidelines || undefined,
      // Opening the annotate step with nothing chosen means "carry on", not
      // "start again at document one" — the queue is long and the first
      // document is the least likely one somebody wants.
      startPosition: ctx.startPosition ?? queue.resumeAt,
      // Where to start comes from the server, per person. A ?seq= the queue
      // kept in the URL outlived the task and the person — the next account
      // to sign in in the same tab started on the last one's document.
      urlParam: false,
      // AnnotatorQueue emits `complete` when the last document is saved.
      // v-bind turns an onX prop into a listener, which is how a binding gets
      // to hand the host a callback without ModuleHost knowing any module's
      // events.
      onComplete: () => ctx.finished?.(),
    };
  },
  async output(ctx): Promise<TaskValue> {
    return { kind: "task", taskId: requireTask(ctx) };
  },
};
