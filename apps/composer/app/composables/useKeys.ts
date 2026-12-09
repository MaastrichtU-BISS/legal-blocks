// Listens for keys on the whole window while a component is mounted, except
// those typed into a field, which belong to the field.

import { onBeforeUnmount, onMounted } from "vue";

const typingIn = (target: EventTarget | null) => !!(target as HTMLElement | null)?.closest("input, textarea, select");

export function useKeys(onKey: (e: KeyboardEvent) => void) {
  const listener = (e: KeyboardEvent) => {
    if (!typingIn(e.target)) onKey(e);
  };
  onMounted(() => window.addEventListener("keydown", listener));
  onBeforeUnmount(() => window.removeEventListener("keydown", listener));
}
