import { describe, expect, it, vi } from "vitest";
import { followDeviceTheme } from "../followDeviceTheme.js";

function fakePage(dark: boolean) {
  const classes = new Set<string>();
  const attributes: Record<string, string> = {};
  const root = {
    classList: { toggle: (name: string, on: boolean) => void (on ? classes.add(name) : classes.delete(name)) },
    setAttribute: (name: string, value: string) => void (attributes[name] = value),
    style: { colorScheme: "" },
  };
  const device = { matches: dark, addEventListener: vi.fn() };
  const theme = () => ({ dark: classes.has("dark"), attribute: attributes["data-theme"], scheme: root.style.colorScheme });
  return { window: { matchMedia: () => device }, document: { documentElement: root }, device, theme };
}

describe("followDeviceTheme", () => {
  it("works as the text written into the head, and follows the device when it changes", () => {
    const page = fakePage(true);
    new Function("window", "document", `(${followDeviceTheme})()`)(page.window, page.document);
    expect(page.theme()).toEqual({ dark: true, attribute: "dark", scheme: "dark" });

    page.device.matches = false;
    page.device.addEventListener.mock.calls[0]![1]();
    expect(page.theme()).toEqual({ dark: false, attribute: "light", scheme: "light" });
  });
});
