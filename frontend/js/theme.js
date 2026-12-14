const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const memory = new Map();
function preference(key, value) {
  if (value !== undefined) memory.set(key, value);
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return memory.get(key);
  }
}
function applyTheme(mode = preference("appearance") || "system") {
  const theme =
    mode === "system" ? (systemTheme.matches ? "dark" : "light") : mode;
  // Only the interactive sample follows the workspace appearance on the home page.
  const target = document.querySelector(".sheets") || document.documentElement;
  target.dataset.theme = theme;
}
applyTheme();
systemTheme.addEventListener("change", () => applyTheme());
addEventListener("pageshow", () => applyTheme());
