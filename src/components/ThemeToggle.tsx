"use client";

import { useId } from "react";
import type { ResolvedTheme } from "@/lib/theme";

interface ThemeToggleProps {
  theme: ResolvedTheme;
  onToggle: (originElement: HTMLElement) => void;
  className?: string;
}

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function ThemeToggle({ theme, onToggle, className = "" }: ThemeToggleProps) {
  const maskId = useId();
  const isNight = theme === "night";
  const label = isNight ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`.trim()}
      data-theme-state={theme}
      aria-label={label}
      title={label}
      onClick={(event) => onToggle(event.currentTarget)}
    >
      <svg
        className="theme-toggle-svg"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="24" height="24" fill="white" />
            <circle
              className="theme-toggle-mask-cut"
              cx="12"
              cy="12"
              r="5.5"
              fill="black"
            />
          </mask>
        </defs>

        <circle
          className="theme-toggle-disc"
          cx="12"
          cy="12"
          r="5"
          fill="currentColor"
          mask={`url(#${maskId})`}
        />

        <g
          className="theme-toggle-rays"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          {RAY_ANGLES.map((angle) => (
            <line
              key={angle}
              x1="12"
              y1="2.2"
              x2="12"
              y2="4.1"
              transform={`rotate(${angle} 12 12)`}
            />
          ))}
        </g>
      </svg>
    </button>
  );
}
