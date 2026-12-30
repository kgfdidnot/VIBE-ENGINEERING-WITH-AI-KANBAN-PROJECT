export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "day" | "night";
export type ColorPalette = "emerald" | "dark" | "blue" | "sky" | "purple";

export const THEME_STORAGE_KEY = "orisis-theme";
export const PALETTE_STORAGE_KEY = "orisis-palette";
export const THEME_COLOR_DAY = "#f5f7fb";
export const THEME_COLOR_NIGHT = "#0e1420";

export const COLOR_PALETTES: { id: ColorPalette; label: string; dot: string }[] = [
  { id: "emerald", label: "Emerald theme", dot: "#0b9b63" },
  { id: "dark", label: "Dark theme", dot: "#1a2234" },
  { id: "blue", label: "Blue theme", dot: "#2563eb" },
  { id: "sky", label: "Sky theme", dot: "#0574a8" },
  { id: "purple", label: "Purple theme", dot: "#7c3aed" },
];

export function normalizeColorPalette(raw: string | null | undefined): ColorPalette {
  if (raw === "emerald" || raw === "dark" || raw === "blue" || raw === "sky" || raw === "purple") {
    return raw;
  }
  return "emerald";
}

export function readStoredColorPalette(): ColorPalette {
  if (typeof window === "undefined") return "emerald";
  try {
    return normalizeColorPalette(window.localStorage.getItem(PALETTE_STORAGE_KEY));
  } catch {
    return "emerald";
  }
}

export function writeStoredColorPalette(palette: ColorPalette): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Storage may be unavailable.
  }
}

export function applyPaletteToDocument(palette: ColorPalette): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.palette = palette;
}

export function normalizeThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === "light" || raw === "day") return "light";
  if (raw === "dark" || raw === "night") return "dark";
  if (raw === "system") return "system";
  return "system";
}

export function getSystemResolvedTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "night";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "day";
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === "light") return "day";
  if (preference === "dark") return "night";
  return getSystemResolvedTheme();
}

export function readStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    return normalizeThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

export function writeStoredThemePreference(preference: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage may be unavailable in private browsing or restricted contexts.
  }
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.classList.toggle("dark", resolved === "night");
  root.style.colorScheme = resolved === "day" ? "light" : "dark";

  const themeColor = resolved === "day" ? THEME_COLOR_DAY : THEME_COLOR_NIGHT;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", themeColor);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function themeRevealDuration(options: {
  coarsePointer: boolean;
  hardwareConcurrency: number;
  reducedMotion: boolean;
}): number {
  if (options.reducedMotion) return 0;
  if (options.coarsePointer && options.hardwareConcurrency > 0 && options.hardwareConcurrency <= 4) {
    return 420;
  }
  if (options.coarsePointer) return 500;
  return 620;
}

export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_STORAGE_KEY}";var pk="${PALETTE_STORAGE_KEY}";var s=null;var p=null;try{s=window.localStorage.getItem(k);p=window.localStorage.getItem(pk)}catch(e){}var r;if(s==="day"||s==="light"){r="day"}else if(s==="night"||s==="dark"){r="night"}else{r=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"night":"day"}var d=document.documentElement;d.dataset.theme=r;if(p==="emerald"||p==="dark"||p==="blue"||p==="sky"||p==="purple"){d.dataset.palette=p}else{d.dataset.palette=r==="night"?"dark":"emerald"}d.classList.toggle("dark",r==="night");d.style.colorScheme=r==="day"?"light":"dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",r==="day"?"${THEME_COLOR_DAY}":"${THEME_COLOR_NIGHT}")}catch(e){}})();`;
