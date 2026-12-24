export const THEMES = [
  ["glass-dark", "Glass Dark"],
  ["glass-light", "Glass Light"],
  ["neon-cyber", "Neon Cyber"],
  ["gta-vi", "GTA VI"],
  ["nordic-frost", "Nordic Frost"],
  ["emerald-terminal", "Emerald Terminal"],
  ["minimalist", "Minimalist (Nothing OS)"],
] as const;

export type Theme = (typeof THEMES)[number][0];
export const THEME_STORAGE_KEY = "viwoni_theme";
export const LEGACY_THEME_STORAGE_KEY = "viwoni-theme";
export const THEME_CHANGED_EVENT = "viwoni:theme-changed";

export function isTheme(value: unknown): value is Theme {
  return THEMES.some(([theme]) => theme === value);
}

export function readSavedTheme(storage: Pick<Storage, "getItem">): Theme {
  const saved = storage.getItem(THEME_STORAGE_KEY);
  if (isTheme(saved)) return saved;
  const legacy = storage.getItem(LEGACY_THEME_STORAGE_KEY);
  return isTheme(legacy) ? legacy : "glass-dark";
}

export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  storage.setItem(THEME_STORAGE_KEY, theme);
}

export function applyTheme(root: Pick<HTMLElement, "dataset">, theme: Theme): void {
  root.dataset.theme = theme;
}
