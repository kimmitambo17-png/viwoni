"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  applyTheme,
  isTheme,
  readSavedTheme,
  saveTheme,
  THEME_CHANGED_EVENT,
  THEMES,
  type Theme,
} from "@/lib/theme";

export default function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<Theme>("glass-dark");
  const [storageMessage, setStorageMessage] = useState("");

  useEffect(() => {
    try {
      const saved = readSavedTheme(window.localStorage);
      applyTheme(document.documentElement, saved);
      setTheme(saved);
    } catch {
      applyTheme(document.documentElement, "glass-dark");
      setTheme("glass-dark");
      setStorageMessage("Theme changed, but this browser could not load its saved preference.");
    }

    const syncTheme = (event: Event) => {
      const nextTheme = (event as CustomEvent<unknown>).detail;
      if (!isTheme(nextTheme)) return;
      applyTheme(document.documentElement, nextTheme);
      setTheme(nextTheme);
    };
    const syncStorage = (event: StorageEvent) => {
      if (event.key !== "viwoni_theme" && event.key !== "viwoni-theme") return;
      try {
        const nextTheme = readSavedTheme(window.localStorage);
        applyTheme(document.documentElement, nextTheme);
        setTheme(nextTheme);
      } catch {
        setStorageMessage("Theme changed, but this browser could not load its saved preference.");
      }
    };
    window.addEventListener(THEME_CHANGED_EVENT, syncTheme);
    window.addEventListener("storage", syncStorage);
    return () => {
      window.removeEventListener(THEME_CHANGED_EVENT, syncTheme);
      window.removeEventListener("storage", syncStorage);
    };
  }, []);

  function changeTheme(event: ChangeEvent<HTMLSelectElement>) {
    const nextTheme = event.currentTarget.value;
    if (!isTheme(nextTheme)) return;

    applyTheme(document.documentElement, nextTheme);
    setTheme(nextTheme);

    try {
      saveTheme(window.localStorage, nextTheme);
      setStorageMessage("");
    } catch {
      setStorageMessage("Theme changed, but this browser could not save it.");
    }
    window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: nextTheme }));
  }

  return (
    <label className={`theme-switcher liquid-pill liquid-sheen flex items-center gap-2 text-sm${compact ? " theme-switcher-compact" : ""}`}>
      <span className={compact ? "theme-switcher-label-compact" : undefined}>Theme</span>
      <select aria-label="Theme" onChange={changeTheme} value={theme}>
        {THEMES.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      {storageMessage && <span aria-live="polite" role="status" className="theme-storage-message">{storageMessage}</span>}
    </label>
  );
}
