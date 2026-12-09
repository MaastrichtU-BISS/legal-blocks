// The lists the workspace itself needs, besides the tabs that show them.
//
// The Tasks tab has to know whether there is anything to make a task from
// before Documents or Labels has ever been opened, and Train a model whether
// there is training data. So these are fetched here, and the tabs list through
// the same functions, which keeps the counts current whenever a tab reloads.

import { computed, ref, type Ref } from "vue";
import { getDatasets, getLabelsets, getTrainingSets } from "../api";
import type { Counts } from "./tabs/blocked";

function tracked<T>(fetch: () => Promise<T[]>) {
  const items = ref([]) as Ref<T[]>;
  const list = async () => (items.value = await fetch());
  return { items, list };
}

export function useLists(hasTrainingData: boolean) {
  const datasets = tracked(getDatasets);
  const labelsets = tracked(getLabelsets);
  // Asking the ML service is wasted on a platform that has none.
  const trainingSets = tracked(hasTrainingData ? getTrainingSets : async () => []);

  const counts = computed<Counts>(() => ({
    datasets: datasets.items.value.length,
    labelsets: labelsets.items.value.length,
    trainingSets: trainingSets.items.value.length,
  }));

  // A failure is the tab's to report when it is opened; here it only leaves a count stale.
  const quietly = (list: () => Promise<unknown>) => void list().catch(() => {});

  function refresh() {
    [datasets, labelsets, trainingSets].forEach((l) => quietly(l.list));
  }
  refresh();

  return {
    datasets: datasets.items,
    labelsets: labelsets.items,
    listDatasets: datasets.list,
    listLabelsets: labelsets.list,
    listTrainingSets: trainingSets.list,
    counts,
    refresh,
  };
}
