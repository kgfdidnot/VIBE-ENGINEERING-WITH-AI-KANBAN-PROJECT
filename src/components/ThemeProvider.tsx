"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  PALETTE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  applyPaletteToDocument,
  applyThemeToDocument,
  normalizeColorPalette,
  normalizeThemePreference,
  readStoredColorPalette,
  readStoredThemePreference,
  resolveTheme,
  writeStoredColorPalette,
  writeStoredThemePreference,
  type ColorPalette,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

export interface ThemeChangeOptions {
  originElement?: HTMLElement | null;
}

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  palette: ColorPalette;
  setPreference: (next: ThemePreference, options?: ThemeChangeOptions) => void;
  setPalette: (next: ColorPalette) => void;
  toggleTheme: (options?: ThemeChangeOptions) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeSnapshot {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  palette: ColorPalette;
}

const SERVER_SNAPSHOT: ThemeSnapshot = {
  preference: "system",
  resolvedTheme: "night",
  palette: "dark",
};

let clientSnapshot: ThemeSnapshot | null = null;
const listeners = new Set<() => void>();

function computeClientSnapshot(): ThemeSnapshot {
  const preference = readStoredThemePreference();
  const resolvedTheme = resolveTheme(preference);
  const storedPalette = readStoredColorPalette();
  const palette: ColorPalette =
    resolvedTheme === "night" && storedPalette === "emerald"
      ? "dark"
      : storedPalette;
  return { preference, resolvedTheme, palette };
}

function getClientSnapshot(): ThemeSnapshot {
  const next = computeClientSnapshot();
  if (
    clientSnapshot &&
    clientSnapshot.preference === next.preference &&
    clientSnapshot.resolvedTheme === next.resolvedTheme &&
    clientSnapshot.palette === next.palette
  ) {
    return clientSnapshot;
  }
  clientSnapshot = next;
  return clientSnapshot;
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

function publishThemeToReact() {
  clientSnapshot = computeClientSnapshot();
  applyThemeToDocument(clientSnapshot.resolvedTheme);
  applyPaletteToDocument(clientSnapshot.palette);
  for (const listener of listeners) {
    listener();
  }
}

function subscribeThemeStore(listener: () => void): () => void {
  listeners.add(listener);

  function handleStorage(event: StorageEvent) {
    if (event.key === THEME_STORAGE_KEY || event.key === PALETTE_STORAGE_KEY) {
      if (event.key === THEME_STORAGE_KEY) {
        const nextPref = normalizeThemePreference(event.newValue);
        const resolved = resolveTheme(nextPref);
        const storedPalette = readStoredColorPalette();
        const palette =
          resolved === "night" && storedPalette === "emerald" ? "dark" : storedPalette;
        clientSnapshot = { preference: nextPref, resolvedTheme: resolved, palette };
      } else {
        const nextPalette = normalizeColorPalette(event.newValue);
        const pref = readStoredThemePreference();
        const resolved = resolveTheme(pref);
        clientSnapshot = { preference: pref, resolvedTheme: resolved, palette: nextPalette };
      }
      applyThemeToDocument(clientSnapshot.resolvedTheme);
      applyPaletteToDocument(clientSnapshot.palette);
      for (const cb of listeners) cb();
    }
  }

  let media: MediaQueryList | null = null;
  function handleMediaChange() {
    if (readStoredThemePreference() !== "system") return;
    publishThemeToReact();
  }

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
    if (typeof window.matchMedia === "function") {
      media = window.matchMedia("(prefers-color-scheme: dark)");
      media.addEventListener("change", handleMediaChange);
    }
  }

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
      media?.removeEventListener("change", handleMediaChange);
    }
  };
}

function useThemeStore(): ThemeContextValue {
  const snapshot = useSyncExternalStore(
    subscribeThemeStore,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    applyThemeToDocument(snapshot.resolvedTheme);
    applyPaletteToDocument(snapshot.palette);
  }, [snapshot.resolvedTheme, snapshot.palette]);

  const setPreference = useCallback((next: ThemePreference) => {
    writeStoredThemePreference(next);
    const resolved = resolveTheme(next);
    if (resolved === "night") {
      writeStoredColorPalette("dark");
    } else if (readStoredColorPalette() === "dark") {
      writeStoredColorPalette("emerald");
    }
    publishThemeToReact();
  }, []);

  const setPalette = useCallback((next: ColorPalette) => {
    writeStoredColorPalette(next);
    writeStoredThemePreference(next === "dark" ? "dark" : "light");
    publishThemeToReact();
  }, []);

  const toggleTheme = useCallback(() => {
    const currentResolved = resolveTheme(readStoredThemePreference());
    const nextPref: ThemePreference =
      currentResolved === "night" ? "light" : "dark";
    setPreference(nextPref);
  }, [setPreference]);

  return useMemo(
    () => ({
      preference: snapshot.preference,
      resolvedTheme: snapshot.resolvedTheme,
      palette: snapshot.palette,
      setPreference,
      setPalette,
      toggleTheme,
    }),
    [
      snapshot.preference,
      snapshot.resolvedTheme,
      snapshot.palette,
      setPreference,
      setPalette,
      toggleTheme,
    ]
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const value = useThemeStore();
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  const fallback = useThemeStore();
  return context ?? fallback;
}
