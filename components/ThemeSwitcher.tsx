"use client";

import { useEffect, useState, type ChangeEvent } from "react";

const themes = [
  ["glass-dark", "Glass Dark"],
  ["glass-light", "Glass Light"],
  ["neon-cyber", "Neon Cyber"],
  ["gta-vi", "GTA VI"],
  ["nordic-frost", "Nordic Frost"],
  ["emerald-terminal", "Emerald Terminal"],
] as const;

type Theme = (typeof themes)[number][0];

function isTheme(value: string | undefined): value is Theme {
  return themes.some(([theme]) => theme === value);
}

export default function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<Theme>("glass-dark");
  const [storageMessage, setStorageMessage] = useState("");

  useEffect(() => {
    const activeTheme = document.documentElement.dataset.theme;
    if (isTheme(activeTheme)) setTheme(activeTheme);
  }, []);

  function changeTheme(event: ChangeEvent<HTMLSelectElement>) {
    const nextTheme = event.currentTarget.value;
    if (!isTheme(nextTheme)) return;

    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);

    try {
      window.localStorage.setItem("viwoni-theme", nextTheme);
      setStorageMessage("");
    } catch {
      setStorageMessage("Theme changed, but this browser could not save it.");
    }
  }

  return (
    <label className={`theme-switcher liquid-pill liquid-sheen flex items-center gap-2 text-sm${compact ? " theme-switcher-compact" : ""}`}>
      <span className={compact ? "sr-only" : undefined}>Theme</span>
      <select aria-label="Theme" onChange={changeTheme} value={theme}>
        {themes.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      {storageMessage && <span aria-live="polite" className="theme-storage-message">{storageMessage}</span>}
    </label>
  );
}
