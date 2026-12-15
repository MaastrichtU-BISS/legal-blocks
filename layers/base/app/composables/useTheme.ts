// The device sets the initial theme. A user's choice overrides it until reload.

import { ref } from "vue";

export type ThemePreference = "light" | "dark";

const preference = ref<ThemePreference>("light");
let initialized = false;
let manuallyChosen = false;

function apply(next: ThemePreference) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", next === "dark");
  root.setAttribute("data-theme", next);
  root.style.colorScheme = next;
}

export function useTheme() {
  function set(next: ThemePreference) {
    manuallyChosen = true;
    preference.value = next;
    apply(next);
  }

  function handleMediaChange(event: MediaQueryListEvent) {
    if (manuallyChosen) return;
    preference.value = event.matches ? "dark" : "light";
    apply(preference.value);
  }

  function init() {
    if (initialized || typeof window === "undefined") return;
    initialized = true;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    manuallyChosen = false;
    preference.value = mediaQuery.matches ? "dark" : "light";
    apply(preference.value);
    mediaQuery.addEventListener("change", handleMediaChange);
  }

  return { preference, set, init };
}
