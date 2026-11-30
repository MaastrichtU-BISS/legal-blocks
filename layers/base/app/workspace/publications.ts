// The Publications tab: everything published to Zenodo from this platform,
// anyone's, newest first. "Publish" opens the publishing module.

import type { WorkspaceTab } from "vue-legal-workspace";
import { getPublications, type PublicationSummary } from "../api";

export const publicationsTab: WorkspaceTab = {
  id: "publications",
  label: "Publications",
  columns: [
    { key: "title", label: "Title" },
    { key: "kind", label: "What" },
    { key: "doi", label: "DOI" },
    { key: "license", label: "Licence" },
    { key: "published_at", label: "Published", align: "end" },
  ],
  list: getPublications,
  createLabel: "Publish",
  createTitle: "Publish to Zenodo",
  empty: "Nothing published yet. Train a model, then publish it, and the data it learned from, with a DOI.",
};

export function publishedOn(p: PublicationSummary): string {
  const date = new Date(p.published_at);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();
}

export function kindLabel(p: PublicationSummary): string {
  return p.kind === "model" ? "Model" : "Dataset";
}
