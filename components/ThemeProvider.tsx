"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applyTheme,
  isTheme,
  readSavedTheme,
  saveTheme,
  THEME_CHANGED_EVENT,
  type Theme,
} from "@/lib/theme";
import { db } from "@/lib/db";
import { readUserConfig, retryUserConfigSync, saveUserConfig } from "@/lib/dashboard-preferences";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  storageMessage: string;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("nothing");
  const [storageMessage, setStorageMessage] = useState("");

  useEffect(() => {
    try {
      const saved = readSavedTheme(window.localStorage);
      applyTheme(document.documentElement, saved);
      setThemeState(saved);
    } catch {
      applyTheme(document.documentElement, "nothing");
      setStorageMessage("Theme preference could not be loaded from this browser.");
    }

    let active = true;
    const syncStorage = (event: StorageEvent) => {
      if (event.key !== "viwoni_theme" && event.key !== "viwoni-theme") return;
      try {
        const nextTheme = readSavedTheme(window.localStorage);
        applyTheme(document.documentElement, nextTheme);
        setThemeState(nextTheme);
      } catch {
        setStorageMessage("Theme preference could not be loaded from this browser.");
      }
    };
    const syncFromAccount = async () => {
      try {
        const config = await readUserConfig();
        if (!active || !config || !isTheme(config.theme)) return;
        applyTheme(document.documentElement, config.theme);
        setThemeState(config.theme);
        saveTheme(window.localStorage, config.theme);
      } catch {
        if (active) setStorageMessage("Could not sync your theme preference from your account.");
      }
    };
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      void syncFromAccount();
      if (session) void retryUserConfigSync().catch(() => undefined);
    });
    void syncFromAccount();
    window.addEventListener("storage", syncStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", syncStorage);
      data.subscription.unsubscribe();
    };
  }, []);

  const setTheme = useCallback((nextTheme: Theme) => {
    applyTheme(document.documentElement, nextTheme);
    setThemeState(nextTheme);
    window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: nextTheme }));
    try {
      saveTheme(window.localStorage, nextTheme);
      setStorageMessage("");
    } catch {
      setStorageMessage("Theme changed, but this browser could not save it.");
    }
    void saveUserConfig({ theme: nextTheme }).then(
      () => setStorageMessage(""),
      () => setStorageMessage("Theme saved on this device; account sync failed."),
    );
  }, []);

  const value = useMemo(() => ({ theme, setTheme, storageMessage }), [theme, setTheme, storageMessage]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context;
}
