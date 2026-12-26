"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  applyTheme,
  isTheme,
  resolveAccountTheme,
  saveTheme,
  THEME_CHANGED_EVENT,
  type Theme,
} from "@/lib/theme";
import { db } from "@/lib/db";
import { retryUserConfigSync, saveUserConfig } from "@/lib/dashboard-preferences";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  storageMessage: string;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("nothing");
  const [storageMessage, setStorageMessage] = useState("");
  const authenticated = useRef(false);
  const userId = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    const syncFromAccount = async (id: string) => {
      let config: unknown;
      try {
        const { data, error } = await db.from("user_preferences")
          .select("config")
          .eq("user_id", id)
          .maybeSingle();
        if (error) throw error;
        config = data?.config;
      } catch {
        if (!active || userId.current !== id) return;
        applyTheme(document.documentElement, "nothing");
        setThemeState("nothing");
        setStorageMessage("Could not sync your theme preference from your account.");
        return;
      }
      if (!active || userId.current !== id) return;
      const nextTheme = resolveAccountTheme(config);
      applyTheme(document.documentElement, nextTheme);
      setThemeState(nextTheme);
      try {
        saveTheme(window.localStorage, nextTheme);
        setStorageMessage("");
      } catch {
        setStorageMessage("Theme applied, but this browser could not save it.");
      }
    };

    const onAuthStateChange = (_event: string, session: { user: { id: string } } | null) => {
      const nextUserId = session?.user.id ?? null;
      if (!nextUserId) {
        authenticated.current = false;
        userId.current = null;
        applyTheme(document.documentElement, "nothing");
        setThemeState("nothing");
        setStorageMessage("");
        return;
      }
      if (userId.current === nextUserId) return;

      authenticated.current = true;
      userId.current = nextUserId;
      applyTheme(document.documentElement, "nothing");
      setThemeState("nothing");
      void syncFromAccount(nextUserId);
      void retryUserConfigSync().catch(() => undefined);
    };

    const { data } = db.auth.onAuthStateChange(onAuthStateChange);
    const syncStorage = (event: StorageEvent) => {
      if (!authenticated.current || (event.key !== "viwoni_theme" && event.key !== "viwoni-theme")) return;
      const nextTheme = isTheme(event.newValue) ? event.newValue : "nothing";
      applyTheme(document.documentElement, nextTheme);
      setThemeState(nextTheme);
    };
    window.addEventListener("storage", syncStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", syncStorage);
      data.subscription.unsubscribe();
    };
  }, []);

  const setTheme = useCallback((nextTheme: Theme) => {
    if (!authenticated.current) return;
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
