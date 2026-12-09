// Exporting the design as a zip, and saying what keeps it from exporting.

import { computed, ref, type Ref } from "vue";
import { exportPipeline } from "@base/api";
import type { Pipeline } from "@legal-blocks/manifest";

export function useExport(pipeline: Ref<Pipeline>, missing: Readonly<Ref<string[]>>, problem: Ref<string>) {
  /** "Building…", "Downloaded.", or nothing. */
  const status = ref("");

  /**
   * Not while arranging: a half-built board is not a mistake. From the first
   * try to export until everything joins up again, what is missing is shown
   * and kept current.
   */
  const tried = ref(false);
  const showMissing = computed(() => tried.value && missing.value.length > 0);

  async function run() {
    problem.value = "";
    tried.value = true;
    status.value = "";
    if (missing.value.length) return;
    status.value = "Building…";
    try {
      await exportPipeline(pipeline.value);
      status.value = "Downloaded.";
    } catch (e) {
      problem.value = e instanceof Error ? e.message : String(e);
      status.value = "";
    }
  }

  /** A new design starts without having tried. */
  function reset() {
    tried.value = false;
  }

  return { status, showMissing, run, reset };
}
