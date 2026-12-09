// Why a tab's create button cannot work yet, named precisely enough to act
// on. Undefined means nothing is in the way.

export interface Counts {
  datasets: number;
  labelsets: number;
  trainingSets: number;
}

export function taskBlocked(c: Counts): string | undefined {
  const missing = [c.datasets ? "" : "documents", c.labelsets ? "" : "labels"].filter(Boolean);
  return missing.length ? `A task needs documents and labels: add ${missing.join(" and ")} first.` : undefined;
}

export function annotationsBlocked(c: Counts): string | undefined {
  return c.datasets ? undefined : "Training data is made from documents: add some in Documents first.";
}

export function modelBlocked(c: Counts): string | undefined {
  return c.trainingSets ? undefined : "A model learns from training data: get annotations in Training data first.";
}
