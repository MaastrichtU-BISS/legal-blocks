// What flows between steps, and what a binding is handed when one mounts.
//
// The port types live here rather than beside any one contract because they are
// the vocabulary every contract speaks.


/** One document as the search API returns it: an id and its own attributes. */
export interface ResultNode {
  id: string;
  data: Record<string, unknown>;
}

/**
 * What a corpus@1 or document-set@1 port carries.
 *
 * "results" is the difference between the two types, and it is why they are
 * two types. A corpus is text to work on; a document set is case law, with
 * dates, instances, domains and citations that a viewer renders and a
 * annotation step has no use for. Collapsing them into {name, full_text}
 * threw all of that away before the visualiser ever saw it.
 */
export type CorpusValue =
  /** rows in the database */
  | { kind: "dataset"; datasetId: number }
  /** the documents themselves, when nothing travels on (an upload saved as a dataset) */
  | { kind: "documents"; documents: { name: string; full_text: string }[] }
  /** search output, unflattened */
  | { kind: "results"; nodes: ResultNode[]; edges: unknown[] };

/** What an annotated-task@1 port carries: a stored task. */
export type TaskValue = { kind: "task"; taskId: number };

/** What a binding is given when the runtime mounts or resolves a node. */
export interface BindingContext {
  nodeId: string;
  config: Record<string, unknown>;
  /** The current user's row id. */
  annotator: number;
  /** The task being worked on, when the workspace has one open. */
  taskId?: number;
  /** What a dataset being created should be called. */
  datasetName?: string;
  /** Where in an annotator's queue to open, when not from the top. */
  startPosition?: number;
  /** The stored thing to open at, when the workspace opened one of its rows. */
  itemId?: string;
  /** Called when a module reports it has nothing left to do. */
  finished?: () => void;
  /** The types the blocks linked into this node put out, so it offers only what it is fed. */
  arriving: string[];
  /** Resolves the value arriving on one of this node's input ports, along its link. */
  input(portName: string): Promise<unknown>;
  /** Re-runs the current view, after something changes its inputs. */
  refresh(): void;
}

/** How the runtime feeds one contract's modules. */
export interface Binding {
  props(ctx: BindingContext): Promise<Record<string, unknown>>;
  output(ctx: BindingContext, portName: string): Promise<unknown>;
}
