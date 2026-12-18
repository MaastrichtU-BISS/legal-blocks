// The screenshots behind each block's Preview button, shown in this order. A
// file is public/previews/<block id>/<shot>.webp. At most five a block: a
// gallery is a glance at what the block looks like, not its manual.

export interface Preview {
  src: string;
  /** What the picture shows, for whoever cannot see it. */
  alt: string;
}

/** By block id: each shot's file name, and what it shows. */
const SHOTS: Record<string, Record<string, string>> = {
  "sign-in": {
    "sign-in": "Signing in with an email and password",
    "create-account": "Creating an account",
    "account-menu": "The signed-in person's menu: change password, sign out",
  },
  "legal-annotation-kit": {
    spans: "A judgment with its facts, claim and reasoning marked, and a relation between two spans",
    "document-tags": "Tagging a whole ruling as granted, rejected or partly granted",
    "new-task": "Making a task: documents, labels and the people who annotate",
    progress: "A task's progress, by annotator and by document",
    labels: "The labels a platform has, each in its colour",
  },
  "legal-blocks-full-text": {
    "fetched-texts": "The text of each judgment a search found, and the one that has none",
    "saved-documents": "The fetched judgments saved among the documents",
  },
  "legal-blocks-get-annotations": {
    "from-tasks": "Taking training data from annotation tasks, with a rule for when annotators differ",
    "from-documents": "Taking training data from a CSV: which columns hold the text and the label",
    "training-data": "The training data that is ready to learn from",
  },
  "vue-fair-publisher": {
    "connect-zenodo": "Connecting a Zenodo account with a personal token",
    describe: "Describing a dataset before publishing it",
    "dataset-card": "Drafting the dataset's card",
    check: "Checking the record and its files before publishing",
    publications: "What was published, with its DOI",
  },
  "vue-iaa-metrics": {
    "agreement-per-label": "Agreement for each label, between every pair of annotators",
    annotations: "Every annotation side by side, filtered by label, document or annotator",
  },
  "vue-legal-docs-import": {
    "files-ready": "Two files read and ready to import",
    "csv-column": "Choosing which column of a CSV is the text",
    documents: "The imported documents",
  },
  "vue-legal-docs-visualizer": {
    "citation-graph": "Cases as a graph of which cites which, grouped in clusters",
    table: "Cases in a table that can be searched, sorted and exported",
  },
  "vue-legal-ml-builder": {
    "choose-model": "Choosing a dataset and the kind of model to train",
    configure: "Naming the model, with a drawing of how it decides",
    training: "Training in progress, stage by stage",
    scores: "The trained model's scores and confusion matrix",
    prediction: "Trying the model on a new text",
  },
  "vue-legal-query-builder": {
    "guided-start": "The guided form: similarity, authority or traditional search",
    "guided-keywords": "Adding keywords, one step of the guided form",
    "free-form": "The free form, with every filter on one page",
    "saved-searches": "Saved searches, each ready to run again",
  },
};

/** A block's screenshots, or none when it has not been photographed. */
export function previewsOf(id: string): Preview[] {
  return Object.entries(SHOTS[id] ?? {}).map(([shot, alt]) => ({ src: `/previews/${id}/${shot}.webp`, alt }));
}

export const previewedBlocks = Object.keys(SHOTS);
