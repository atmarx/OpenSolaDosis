import { useState, useEffect, useCallback } from "preact/hooks";

export type Theme = "light" | "dark" | "system";

export interface Settings {
  theme: Theme;
  showBackground: boolean;
}

const STORAGE_KEY = "dmtp-settings";

const DEFAULTS: Settings = {
  theme: "system",
  showBackground: true,
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULTS, ...parsed };
  } catch {
    return DEFAULTS;
  }
}

function save(settings: Settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function getResolvedTheme(theme: Theme): "light" | "dark" {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function useSettings() {
  const [settings, setSettingsState] = useState<Settings>(load);
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    getResolvedTheme(load().theme)
  );

  const setSettings = useCallback((update: Partial<Settings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...update };
      save(next);
      return next;
    });
  }, []);

  // Apply theme to document
  useEffect(() => {
    const r = getResolvedTheme(settings.theme);
    setResolved(r);
    document.documentElement.setAttribute("data-theme", r);
  }, [settings.theme]);

  // Listen for system theme changes
  useEffect(() => {
    if (settings.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const r = getResolvedTheme("system");
      setResolved(r);
      document.documentElement.setAttribute("data-theme", r);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [settings.theme]);

  return { settings, setSettings, resolvedTheme: resolved };
}
