// Keys the board answers to, unless someone is typing in a field.

import { onBeforeUnmount, onMounted } from "vue";

export function useBoardKeys(keys: { escape(): void; remove(): boolean }) {
  function onKey(e: KeyboardEvent) {
    if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
    if (e.key === "Escape") keys.escape();
    // Only swallowed when it removed something, so Backspace still navigates otherwise.
    if ((e.key === "Delete" || e.key === "Backspace") && keys.remove()) e.preventDefault();
  }

  onMounted(() => window.addEventListener("keydown", onKey));
  onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
}
