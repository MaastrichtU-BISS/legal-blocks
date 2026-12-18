// Keeps the open project's board as it changes. There is no Save button.

import { ref, watch, type Ref } from "vue";
import { splitSecrets, type Pipeline, type Registry } from "@legal-blocks/manifest";
import type { Point } from "../usePlatformDraft";
import { saveBoard } from "./store";

export function useSavedBoard(id: string, pipeline: Ref<Pipeline>, signInAt: Ref<Point>, registry: Registry) {
  /** Why the last change was not kept, or nothing. */
  const saveProblem = ref("");

  watch(
    [pipeline, signInAt],
    () => {
      // Tokens stay out: browser storage is readable by any script on the
      // page, and Export all writes it to a file people pass around.
      const { clean } = splitSecrets(pipeline.value, registry);
      try {
        saveProblem.value = saveBoard(id, { pipeline: clean, signInAt: signInAt.value })
          ? ""
          : "This project was deleted, so changes here are not saved.";
      } catch {
        saveProblem.value = "This browser's storage is full or blocked, so changes here are not saved.";
      }
    },
    { deep: true },
  );

  return { saveProblem };
}
