// vue-legal-ml-builder. Its adapter calls the platform's ML operations, which
// sign each request for whoever is signed in; the page never holds a token
// and never learns where the service is.

import { createSelfHostedAdapter } from "vue-legal-ml-builder";
import type { Binding } from "./types";

export const MLAdapter: Binding = {
  async props(ctx) {
    return {
      adapter: createSelfHostedAdapter({ apiUrl: "/api/services/ml" }),
      modelId: ctx.itemId,
      // The wizard's Cancel closes the window it was opened in.
      onClose: () => ctx.finished?.(),
    };
  },
  async output() {
    throw new Error("the ML workbench has no output ports");
  },
};
