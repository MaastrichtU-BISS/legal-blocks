// Sign-in sits on the board like a block, so it can be dragged in, moved and
// removed like one. It is not one: in the design it is the `login` flag, and
// its position is kept apart from the blocks'.

import type { Step } from "../usePlatformDraft";

export const SIGN_IN_ID = "sign-in";

export const isSignIn = (id: string) => id === SIGN_IN_ID;

export const signInStep: Step = {
  node: { id: SIGN_IN_ID, module: SIGN_IN_ID, label: "Sign-in" },
  manifest: { id: SIGN_IN_ID, name: "Sign-in", icon: "user" } as Step["manifest"],
};
