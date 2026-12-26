export const THEMES = [
  ["nothing", "Nothing OS"],
  ["minimal", "Minimal"],
  ["glass", "Glass"],
] as const;

export type Theme = (typeof THEMES)[number][0];
export const THEME_STORAGE_KEY = "viwoni_theme";
export const LEGACY_THEME_STORAGE_KEY = "viwoni-theme";
export const THEME_CHANGED_EVENT = "viwoni:theme-changed";

export function isTheme(value: unknown): value is Theme {
  return THEMES.some(([theme]) => theme === value);
}

export function resolveAccountTheme(config: unknown): Theme {
  if (!config || typeof config !== "object" || Array.isArray(config)) return "nothing";
  const theme = "theme" in config ? config.theme : undefined;
  return isTheme(theme) ? theme : "nothing";
}

export function readSavedTheme(storage: Pick<Storage, "getItem">): Theme {
  const saved = storage.getItem(THEME_STORAGE_KEY);
  if (isTheme(saved)) return saved;
  const legacy = storage.getItem(LEGACY_THEME_STORAGE_KEY);
  if (isTheme(legacy)) return legacy;
  const previous = saved ?? legacy;
  if (previous === "minimalist") return "nothing";
  if (["glass-dark", "glass-light", "neon-cyber", "gta-vi", "nordic-frost", "emerald-terminal"].includes(previous ?? "")) return "glass";
  return "nothing";
}

export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  storage.setItem(THEME_STORAGE_KEY, theme);
}

export function applyTheme(root: Pick<HTMLElement, "dataset">, theme: Theme): void {
  root.dataset.theme = theme;
}
