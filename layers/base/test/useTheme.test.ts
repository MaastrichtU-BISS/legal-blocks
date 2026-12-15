import { afterEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "../app/composables/useTheme.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useTheme", () => {
  it("uses the device preference until the user chooses a theme", () => {
    let matches = true;
    const listeners: ((event: MediaQueryListEvent) => void)[] = [];
    const classes = new Set<string>();
    const attributes: Record<string, string> = {};
    const root = {
      classList: {
        toggle(name: string, enabled: boolean) {
          if (enabled) classes.add(name);
          else classes.delete(name);
        },
      },
      setAttribute(name: string, value: string) {
        attributes[name] = value;
      },
      style: { colorScheme: "" },
    };
    const mediaQuery = {
      get matches() {
        return matches;
      },
      addEventListener(_type: "change", listener: (event: MediaQueryListEvent) => void) {
        listeners.push(listener);
      },
    };
    const getItem = vi.fn(() => "light");
    const setItem = vi.fn();

    vi.stubGlobal("window", {
      matchMedia: vi.fn(() => mediaQuery),
      localStorage: { getItem, setItem },
    });
    vi.stubGlobal("document", { documentElement: root });

    const app = useTheme();
    app.init();

    expect(app.preference.value).toBe("dark");
    expect(classes.has("dark")).toBe(true);

    matches = false;
    for (const listener of listeners) {
      listener({ matches } as MediaQueryListEvent);
    }

    expect(app.preference.value).toBe("light");
    expect(attributes["data-theme"]).toBe("light");
    expect(root.style.colorScheme).toBe("light");
    expect(getItem).not.toHaveBeenCalled();

    app.set("dark");
    matches = false;
    for (const listener of listeners) {
      listener({ matches } as MediaQueryListEvent);
    }

    expect(app.preference.value).toBe("dark");
    expect(classes.has("dark")).toBe(true);
    expect(setItem).not.toHaveBeenCalled();
  });
});
