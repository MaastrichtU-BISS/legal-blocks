// vue-fair-publisher. Its adapter calls the platform's publishing operations,
// which forward to the ML service as whoever is signed in. A Zenodo token the
// person types passes through once and is kept by the ML service, encrypted.
//
// Workspace only, and only with sign-in (the manifest's needsSignIn): a
// deposit is made under one person's own account.

import { createHttpAdapter } from "vue-fair-publisher";
import type { KindBindings } from "./types";

export const PublishingAdapter: KindBindings = {
  workspace: {
    async props() {
      return { adapter: createHttpAdapter({ baseUrl: "/api/services/ml/publishing" }) };
    },
    async output() {
      throw new Error("publishing has no output ports");
    },
  },
};
