// One workspace tab, as this platform describes it.

import type { WorkspaceTab } from "vue-legal-workspace";
import type { Removal } from "./removal";

export interface Tab extends WorkspaceTab {
  /** The button that opens a row. The package reads it; its types have not caught up. */
  openLabel?: string;
  /** How a row is removed, when it can be. */
  removal?: Removal;
}
