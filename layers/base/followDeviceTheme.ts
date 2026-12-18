/**
 * Light or dark, as the device or browser is set, and changing along with it.
 *
 * It is written into the page's head as text (nuxt.config.ts) so that it runs
 * before the first paint: later, a dark page would flash white. It can
 * therefore use nothing from outside its own body.
 */
export function followDeviceTheme() {
  const device = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const theme = device.matches ? "dark" : "light";
    const root = document.documentElement;
    root.classList.toggle("dark", device.matches);
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
  };
  apply();
  device.addEventListener("change", apply);
}
