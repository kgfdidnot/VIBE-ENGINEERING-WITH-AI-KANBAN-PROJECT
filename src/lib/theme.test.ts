import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_COLOR_DAY,
  THEME_COLOR_NIGHT,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  normalizeThemePreference,
  readStoredThemePreference,
  themeRevealDuration,
  writeStoredThemePreference,
} from "./theme";

describe("theme utilities", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("normalizes legacy and modern theme values", () => {
    expect(normalizeThemePreference("day")).toBe("light");
    expect(normalizeThemePreference("night")).toBe("dark");
    expect(normalizeThemePreference("light")).toBe("light");
    expect(normalizeThemePreference("dark")).toBe("dark");
    expect(normalizeThemePreference("system")).toBe("system");
    expect(normalizeThemePreference(null)).toBe("system");
    expect(normalizeThemePreference("unknown")).toBe("system");
  });

  it("reads and writes localStorage safely even when storage throws", () => {
    writeStoredThemePreference("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(readStoredThemePreference()).toBe("light");

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });

    expect(readStoredThemePreference()).toBe("system");
    expect(() => writeStoredThemePreference("dark")).not.toThrow();
  });

  it("applies data-theme, dark class, color-scheme, and theme-color meta tag", () => {
    applyThemeToDocument("day");
    expect(document.documentElement.dataset.theme).toBe("day");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(
      document.querySelector('meta[name="theme-color"]')?.getAttribute("content")
    ).toBe(THEME_COLOR_DAY);

    applyThemeToDocument("night");
    expect(document.documentElement.dataset.theme).toBe("night");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(
      document.querySelector('meta[name="theme-color"]')?.getAttribute("content")
    ).toBe(THEME_COLOR_NIGHT);
  });

  it("shortens the cinematic reveal on low-power touch devices and skips it for reduced motion", () => {
    expect(themeRevealDuration({ coarsePointer: false, hardwareConcurrency: 8, reducedMotion: false })).toBe(620);
    expect(themeRevealDuration({ coarsePointer: true, hardwareConcurrency: 8, reducedMotion: false })).toBe(500);
    expect(themeRevealDuration({ coarsePointer: true, hardwareConcurrency: 4, reducedMotion: false })).toBe(420);
    expect(themeRevealDuration({ coarsePointer: true, hardwareConcurrency: 2, reducedMotion: true })).toBe(0);
  });
});
