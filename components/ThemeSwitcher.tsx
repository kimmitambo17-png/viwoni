"use client";

import { type ChangeEvent } from "react";
import { THEMES, type Theme } from "@/lib/theme";
import { useTheme } from "@/components/ThemeProvider";

export default function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme, storageMessage } = useTheme();

  function changeTheme(event: ChangeEvent<HTMLSelectElement>) {
    setTheme(event.currentTarget.value as Theme);
  }

  return (
    <label className={`theme-switcher liquid-pill liquid-sheen flex items-center gap-2 text-sm${compact ? " theme-switcher-compact" : ""}`}>
      <span className={compact ? "sr-only" : undefined}>Theme</span>
      <select aria-label="Theme" onChange={changeTheme} value={theme}>
        {THEMES.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      {storageMessage && <span aria-live="polite" role="status" className="theme-storage-message">{storageMessage}</span>}
    </label>
  );
}
