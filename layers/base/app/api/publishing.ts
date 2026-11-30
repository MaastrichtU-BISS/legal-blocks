// What has been published from this platform, for the workspace's
// Publications tab. Publishing itself is the module's, through its adapter.

import { json } from "./http";

export interface PublicationSummary {
  id: string;
  kind: "dataset" | "model";
  title: string;
  doi: string;
  record_url: string;
  license: string;
  access: string;
  published_at: string;
  /** Published by whoever is looking. */
  mine: boolean;
}

export async function getPublications(): Promise<PublicationSummary[]> {
  const body = await json<{ publications: PublicationSummary[] }>(
    await fetch("/api/services/ml/publishing/registry"),
    "loading publications",
  );
  return body.publications;
}
