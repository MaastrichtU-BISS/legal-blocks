// Removing a row from a workspace tab.
//
// vue-legal-workspace has no notion of removing. A tab that allows it gains
// one more column, filled through that column's cell slot with the shared
// RemoveButton, so neither the package nor the button knows what the rows are.
// Each tab's file says what removing one of its rows means.

import type { Column, Row } from "vue-legal-workspace";
import type { Tab } from "./tab";

export const REMOVE_COLUMN = "remove";

export interface Removal<T = Row> {
  name(row: T): string;
  /** What goes with it, such as "its 960 documents". */
  consequence?(row: T): string | undefined;
  /** Whether this person may remove it at all. No button when not. */
  allowed?(row: T): boolean;
  /** Why this row cannot be removed now, when that is known without asking. */
  blocked?(row: T): string | undefined;
  remove(row: T): Promise<void>;
}

const removeColumn: Column = { key: REMOVE_COLUMN, label: "", align: "end" };

export function withRemoval<T>(tab: Tab, removal: Removal<T>): Tab {
  return { ...tab, columns: [...tab.columns, removeColumn], removal: removal as unknown as Removal };
}

/** "Remove the task first", for a row other things still use. */
export function usedBy(tasks: number, what: string): string | undefined {
  if (tasks === 0) return undefined;
  return tasks === 1
    ? `A task uses ${what}. Remove the task first.`
    : `${tasks} tasks use ${what}. Remove those tasks first.`;
}
