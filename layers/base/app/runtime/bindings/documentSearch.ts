// Search documents (vue-legal-query-builder): a form that asks the
// platform's legal-docs service, and the cases it found, held on the page.
//
// Search answers with a citation network and stops there. It does not write
// documents anywhere and does not reduce a case to its text: turning results
// into something annotatable means fetching each judgment, which is Get full
// text's job. The search is kept as what was asked (Port.keep), and the
// results go straight to the blocks after it.

import { keepRequest, searchDocuments, searchLaws } from "../../api";
import { recordResults, resultValue, type Found } from "./searchResults";
import { keptQuery, queryForNow } from "./searchQuery";
import type { Binding, BindingContext, CorpusValue, ResultNode } from "./types";

export const DocumentSearch: Binding = {
  async props(ctx) {
    return searchProps(ctx, async (found, query) => {
      recordResults(ctx.nodeId, found);
      await keepRequest(ctx.nodeId, keptQuery(query), found.nodes.length);
    });
  },
  async output(ctx): Promise<CorpusValue> {
    return resultValue(ctx.nodeId);
  },
};

/**
 * Runs a kept search again, so the blocks after it read what it finds now.
 * Returns how many it found.
 */
export async function rerunSearch(nodeId: string, query: unknown): Promise<number> {
  const found = asFound(await searchDocuments(queryForNow(query)));
  recordResults(nodeId, found);
  return found.nodes.length;
}

function asFound(result: { nodes?: unknown[]; edges?: unknown[] }): Found {
  return { nodes: (result.nodes ?? []) as ResultNode[], edges: result.edges ?? [] };
}

/**
 * The query builder's props.
 *
 * The form builds queries and never sends one — this hands the work to the
 * platform's own legal-docs service, which holds the access token and
 * calls the API itself. Nothing on this page has a credential, and nothing on
 * it can choose an endpoint: it asks for a search, not for a URL.
 */
async function searchProps(
  ctx: BindingContext,
  keep: (found: Found, query: unknown) => Promise<void>,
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
      await keep(asFound(result), query);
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
