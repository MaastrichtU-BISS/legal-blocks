// The three modules that deal in documents: bringing them in, finding them
// elsewhere, and drawing them.
//
// Together because they share the session stores below. In a pipeline nothing
// is written down, so "what this step produced" has to be held somewhere for
// the next step to read — these maps are that somewhere, and they are the only
// state the runtime keeps.

import { reactive, ref } from "vue";
import { createDataset, importFormats, keepRequest, parseDocument, searchDocuments, searchLaws } from "../../api";
import { csvReader, expandTables, type ImportedDocument } from "../../sources/table-import";
import type { BindingContext, CorpusValue, KindBindings, ResultNode } from "./types";
import { resultsOf } from "./values";
import { keptQuery, queryForNow } from "./searchQuery";

// --- bringing documents in ---------------------------------------------------

/** Uploaded documents held for the session, when nothing is being stored. */
const sessionUploads = new Map<string, { name: string; full_text: string }[]>();

export const DocumentImport: KindBindings = {
  workspace: {
    async props(ctx) {
      return importProps(async (documents) => {
        await createDataset(
          ctx.datasetName ?? String(ctx.config.dataset_name ?? "Documents"),
          documents,
        );
        ctx.refresh();
      });
    },
    async output(): Promise<CorpusValue> {
      // In a platform that stores its work, uploading makes a dataset that
      // tasks are created against — the documents do not travel to one fixed
      // next step.
      return { kind: "documents", documents: [] };
    },
  },

  pipeline: {
    async props(ctx) {
      return importProps(async (documents) => {
        sessionUploads.set(ctx.nodeId, documents);
        ctx.produced();
      });
    },
    async output(ctx): Promise<CorpusValue> {
      return { kind: "documents", documents: sessionUploads.get(ctx.nodeId) ?? [] };
    },
  },
};

/**
 * The import component's props: one reader that sends every file to this
 * platform's parser.
 *
 * Including plain text, which the component could read by itself. Two reasons
 * it should not here. The parser normalises what it reads — LF line endings, no
 * byte order mark — and annotation offsets are character positions, so a .txt
 * read in the page would land differently from the same content inside a .docx
 * read on the server. And a file that cannot be read comes back with a reason
 * written in one place rather than two.
 */
async function importProps(
  keep: (documents: ImportedDocument[]) => Promise<void>,
): Promise<Record<string, unknown>> {
  const extensions = await importFormats();
  return {
    readers: [
      {
        extensions,
        label: describeFormats(extensions),
        read: (file: File) => parseDocument(file),
      },
      // A table is read in the page: it is already text, and it becomes many
      // documents rather than one. See sources/table-import.ts.
      csvReader,
    ],
    onPrepare: expandTables,
    onImport: keep,
  };
}

/** Names a set of extensions for the drop zone: "Text, PDF, Word or HTML". */
function describeFormats(extensions: string[]): string {
  const names = new Set<string>();
  for (const ext of extensions) {
    if ([".txt", ".text", ".md"].includes(ext)) names.add("Text");
    else if (ext === ".pdf") names.add("PDF");
    else if (ext === ".docx") names.add("Word");
    else if ([".html", ".htm", ".xhtml"].includes(ext)) names.add("HTML");
    else names.add(ext.replace(".", "").toUpperCase());
  }
  const list = [...names];
  if (list.length < 2) return list[0] ?? "No formats available";
  return `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
}

// --- finding documents elsewhere ---------------------------------------------

/**
 * Search results held for the session, in both kinds: a stored platform keeps
 * results only once somebody saves them as documents.
 *
 * Reactive, so a step reading them (Get full text) follows each new search
 * without being remounted.
 */
const sessionResults = reactive(new Map<string, { nodes: ResultNode[]; edges: unknown[] }>());
const lastSearch = ref<string | null>(null);
/** Counts searches finished on this page, for views that redraw after each. */
export const searchesRun = ref(0);

/** What the most recent search on this page found, for a step beside it. */
export function latestSearchResults(): ResultNode[] {
  return lastSearch.value ? (sessionResults.get(lastSearch.value)?.nodes ?? []) : [];
}

/**
 * vue-legal-query-builder. Search answers with a citation network and stops
 * there, in both modes. It does not write documents anywhere and does not
 * reduce a case to its text: turning results into something annotatable means
 * fetching each judgment, which is the preprocessing module's job.
 */
export const DocumentSearch: KindBindings = {
  workspace: {
    async props(ctx) {
      // The search is kept as what was asked (Port.keep), and the results go
      // straight to the blocks after it.
      return searchProps(ctx, async (result, query) => {
        sessionResults.set(ctx.nodeId, result);
        lastSearch.value = ctx.nodeId;
        searchesRun.value++;
        await keepRequest(ctx.nodeId, keptQuery(query), result.nodes.length);
        ctx.produced();
      });
    },
    async output(ctx): Promise<CorpusValue> {
      return resultValue(ctx.nodeId);
    },
  },

  pipeline: {
    async props(ctx) {
      return searchProps(ctx, async (result) => {
        sessionResults.set(ctx.nodeId, result);
        lastSearch.value = ctx.nodeId;
        ctx.produced();
      });
    },
    async output(ctx): Promise<CorpusValue> {
      return resultValue(ctx.nodeId);
    },
  },
};

/**
 * Runs a kept search again, so the blocks after it read what it finds now.
 * Returns how many it found.
 */
export async function rerunSearch(nodeId: string, query: unknown): Promise<number> {
  const result = await searchDocuments(queryForNow(query));
  const nodes = (result.nodes ?? []) as ResultNode[];
  sessionResults.set(nodeId, { nodes, edges: (result.edges ?? []) as unknown[] });
  lastSearch.value = nodeId;
  searchesRun.value++;
  return nodes.length;
}

/** Whether this search step has results on this page yet. */
export function hasResults(nodeId: string): boolean {
  return sessionResults.has(nodeId);
}

/** What this search step has found so far, empty before the first search. */
function resultValue(nodeId: string): CorpusValue {
  const result = sessionResults.get(nodeId);
  return { kind: "results", nodes: result?.nodes ?? [], edges: result?.edges ?? [] };
}

/**
 * The query builder's props, differing only in what happens to the results.
 *
 * The form builds queries and never sends one — both of these hand the work to
 * this platform's own legal-docs service, which holds the access token and
 * calls the API itself. Nothing on this page has a credential, and nothing on
 * it can choose an endpoint: it asks for a search, not for a URL.
 */
async function searchProps(
  ctx: BindingContext,
  keep: (result: { nodes: ResultNode[]; edges: unknown[] }, query: unknown) => Promise<void>,
): Promise<Record<string, unknown>> {
  return {
    title: ctx.config.title ?? "Find documents",

    // Guided mode needs a structure. The composer offers a template by name or
    // an uploaded file instead, and the export drops whichever of the two was
    // not chosen — so a structure present here is one somebody meant to use.
    // The form falls back to its default template when it gets neither, so an
    // unconfigured guided step still works.
    type: ctx.config.mode === "guided" ? "guided" : "free",
    guidedTemplate: ctx.config.guided_template,
    guidedStructure: parseGuidedStructure(ctx.config.guided_structure),

    onSubmit: async (query: unknown) => {
      const result = await searchDocuments(query);
      await keep(
        {
          nodes: (result.nodes ?? []) as ResultNode[],
          edges: (result.edges ?? []) as unknown[],
        },
        query,
      );
      ctx.refresh();
      return result;
    },

    // The law selector looks legislation up as the user types. Without this
    // callback the block says so, rather than appearing to find nothing.
    onSearchLaws: searchLaws,
  };
}

/**
 * A guided structure uploaded in the composer, or undefined when the step is
 * using a template instead.
 *
 * Bad JSON stops the step with the parser's complaint rather than quietly
 * falling back to the template: someone who uploaded a structure wants that
 * structure, and a form that silently shows a different one is worse than one
 * that says what is wrong with what they uploaded.
 */
function parseGuidedStructure(value: unknown): unknown {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  try {
    return JSON.parse(value);
  } catch (e) {
    throw new Error(
      `the guided structure is not valid JSON: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
}

// --- drawing them ------------------------------------------------------------

/**
 * vue-legal-docs-visualizer. A pure view: it renders what it is given, so it
 * works identically either way. Its manifest declares no output, so a design
 * ends there; output() is kept only because every binding has one.
 */
export const DocumentPassthrough: KindBindings = {
  workspace: {
    async props(ctx) {
      return visualiserProps((await ctx.input("documents")) as CorpusValue);
    },
    async output(ctx): Promise<CorpusValue> {
      return (await ctx.input("documents")) as CorpusValue;
    },
  },

  pipeline: {
    async props(ctx) {
      return visualiserProps((await ctx.input("documents")) as CorpusValue);
    },
    async output(ctx): Promise<CorpusValue> {
      return (await ctx.input("documents")) as CorpusValue;
    },
  },
};

/** The documents and citations the viewer draws. */
async function visualiserProps(value: CorpusValue): Promise<Record<string, unknown>> {
  return {
    docs: await resultsOf(value),
    edges: value.kind === "results" ? value.edges : [],
  };
}
