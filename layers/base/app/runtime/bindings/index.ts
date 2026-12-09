// Host bindings — the runtime's side of each module's data-access contract.
//
//   the port type says WHAT data flows        (corpus@1, annotated-task@1)
//   the binding says HOW the module gets it   (a task from the database, ...)
//
// A module declares only its ports and the contract it wants, never where its
// data lives: legal-annotation-kit ships createLazySource "for hosts with an
// external backend", and the platform is that host. A new module reusing an
// existing contract needs nothing here; a new contract needs one file.

import { AnnotationSource } from "./annotation";
import { DocumentImport } from "./documentImport";
import { DocumentSearch } from "./documentSearch";
import { DocumentPassthrough } from "./documentView";
import { FullText } from "./fulltext";
import { MetricsSource } from "./metrics";
import { MLAdapter } from "./ml";
import { PublishingAdapter } from "./publishing";
import { TrainingSource } from "./training";
import type { Binding } from "./types";

export type {
  Binding,
  BindingContext,
  CorpusValue,
  ResultNode,
  TaskValue,
} from "./types";

/** Every contract the registry's manifests can name. */
const contracts: Record<string, Binding> = {
  AnnotationSource,
  MetricsSource,
  DocumentImport,
  DocumentSearch,
  DocumentPassthrough,
  MLAdapter,
  PublishingAdapter,
  TrainingSource,
  FullText,
};

export function bindingFor(host: string | undefined): Binding {
  if (!host) {
    throw new Error("module manifest has no host contract");
  }
  const binding = contracts[host];
  if (!binding) {
    throw new Error(
      `no host binding for contract "${host}" — add one under runtime/bindings/ and list it here`,
    );
  }
  return binding;
}
