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
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  normalizeThemePreference,
  prefersReducedMotion,
  readStoredThemePreference,
  resolveTheme,
  themeRevealDuration,
  writeStoredThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

export interface ThemeChangeOptions {
  originElement?: HTMLElement | null;
}

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference, options?: ThemeChangeOptions) => void;
  toggleTheme: (options?: ThemeChangeOptions) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

type ViewTransitionHandle = {
  ready: Promise<void>;
  updateCallbackDone: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionHandle;
};

let activeViewTransition: ViewTransitionHandle | null = null;

interface ThemeSnapshot {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
}

const SERVER_SNAPSHOT: ThemeSnapshot = {
  preference: "system",
  resolvedTheme: "night",
};

let clientSnapshot: ThemeSnapshot | null = null;
const listeners = new Set<() => void>();

function computeClientSnapshot(): ThemeSnapshot {
  const preference = readStoredThemePreference();
  return { preference, resolvedTheme: resolveTheme(preference) };
}

function getClientSnapshot(): ThemeSnapshot {
  const next = computeClientSnapshot();
  if (
    clientSnapshot &&
    clientSnapshot.preference === next.preference &&
    clientSnapshot.resolvedTheme === next.resolvedTheme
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
  for (const listener of listeners) {
    listener();
  }
}

function notifyThemeListeners() {
  publishThemeToReact();
}

function applyStoredThemeToDocument() {
  applyThemeToDocument(resolveTheme(readStoredThemePreference()));
}

function subscribeThemeStore(listener: () => void): () => void {
  listeners.add(listener);

  function handleStorage(event: StorageEvent) {
    if (event.key === THEME_STORAGE_KEY) {
      const nextPref = normalizeThemePreference(event.newValue);
      clientSnapshot = {
        preference: nextPref,
        resolvedTheme: resolveTheme(nextPref),
      };
      applyThemeToDocument(clientSnapshot.resolvedTheme);
      for (const cb of listeners) cb();
    }
  }

  let media: MediaQueryList | null = null;
  function handleMediaChange() {
    if (readStoredThemePreference() !== "system") return;
    notifyThemeListeners();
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

function runThemeTransition(originElement?: HTMLElement | null) {
  if (typeof document === "undefined") {
    publishThemeToReact();
    return;
  }

  const reduced = prefersReducedMotion();
  const doc = document as ViewTransitionDocument;
  const root = document.documentElement;

  const crossfade = () => {
    root.classList.remove("theme-vt-lite", "theme-view-transition");
    root.classList.add("theme-crossfade");
    applyStoredThemeToDocument();
    publishThemeToReact();
    window.setTimeout(() => {
      root.classList.remove("theme-crossfade");
    }, reduced ? 140 : 200);
  };

  if (reduced || typeof doc.startViewTransition !== "function") {
    activeViewTransition?.skipTransition();
    activeViewTransition = null;
    crossfade();
    return;
  }

  activeViewTransition?.skipTransition();
  activeViewTransition = null;

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (originElement) {
    const rect = originElement.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  }
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
  const duration = themeRevealDuration({
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    hardwareConcurrency: navigator.hardwareConcurrency || 8,
    reducedMotion: false,
  });

  root.classList.add("theme-vt-lite");

  let transition: ViewTransitionHandle;
  try {
    transition = doc.startViewTransition(() => {
      applyStoredThemeToDocument();
    });
  } catch {
    crossfade();
    return;
  }

  activeViewTransition = transition;

  // Keep React work out of the synchronous browser snapshot callback.
  void transition.updateCallbackDone
    .catch(() => undefined)
    .then(() => {
      if (activeViewTransition === transition) publishThemeToReact();
    });

  void transition.ready
    .then(() => {
      if (activeViewTransition !== transition) return;
      root.classList.add("theme-view-transition");
      const animation = root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${maxRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
      return animation.finished.catch(() => undefined);
    })
    .catch(() => {
      if (activeViewTransition === transition) publishThemeToReact();
    })
    .finally(() => {
      if (activeViewTransition === transition) {
        root.classList.remove("theme-view-transition", "theme-vt-lite");
        activeViewTransition = null;
      }
    });
}

function useThemeStore(): ThemeContextValue {
  const snapshot = useSyncExternalStore(
    subscribeThemeStore,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    applyThemeToDocument(snapshot.resolvedTheme);
  }, [snapshot.resolvedTheme]);

  const setPreference = useCallback(
    (next: ThemePreference, options?: ThemeChangeOptions) => {
      writeStoredThemePreference(next);
      runThemeTransition(options?.originElement);
    },
    []
  );

  const toggleTheme = useCallback(
    (options?: ThemeChangeOptions) => {
      const currentResolved = resolveTheme(readStoredThemePreference());
      const nextPref: ThemePreference =
        currentResolved === "night" ? "light" : "dark";
      setPreference(nextPref, options);
    },
    [setPreference]
  );

  return useMemo(
    () => ({
      preference: snapshot.preference,
      resolvedTheme: snapshot.resolvedTheme,
      setPreference,
      toggleTheme,
    }),
    [snapshot.preference, snapshot.resolvedTheme, setPreference, toggleTheme]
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
