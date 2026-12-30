"use client";

import { COLOR_PALETTES, type ColorPalette } from "@/lib/theme";
import { useTheme } from "./ThemeProvider";

export function ThemePicker({ className = "" }: { className?: string }) {
  const { palette, setPalette } = useTheme();

  return (
    <div
      className={`theme-picker ${className}`.trim()}
      role="group"
      aria-label="Color theme palette"
    >
      {COLOR_PALETTES.map((item) => {
        const active = palette === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-pressed={active}
            title={item.label}
            className={`theme-dot${active ? " active" : ""}`}
            style={{ backgroundColor: item.dot }}
            onClick={() => setPalette(item.id as ColorPalette)}
          />
        );
      })}
    </div>
  );
}
