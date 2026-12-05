"use client";

import { Columns3, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "@/lib/kanban";

interface BoardHeaderProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  totalCards: number;
}

export function BoardHeader({
  theme,
  onThemeChange,
  totalCards,
}: BoardHeaderProps) {
  return (
    <header
      className="sticky top-0 z-20 border-b backdrop-blur-md"
      style={{
        backgroundColor: "var(--bg-header)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
            style={{
              background:
                "linear-gradient(135deg, var(--accent-indigo), var(--accent-teal))",
            }}
            aria-hidden="true"
          >
            <Columns3 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                ORISIS
              </h1>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                style={{
                  backgroundColor: "var(--accent-indigo-soft)",
                  color: "var(--accent-indigo)",
                }}
              >
                {totalCards} {totalCards === 1 ? "task" : "tasks"}
              </span>
            </div>
            <p
              className="text-xs sm:text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              Product Delivery Board
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Theme mode"
          className="inline-flex items-center rounded-xl border p-1"
          style={{
            backgroundColor: "var(--bg-column)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => onThemeChange("day")}
            aria-pressed={theme === "day"}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all sm:text-sm"
            style={
              theme === "day"
                ? {
                    backgroundColor: "var(--bg-card)",
                    color: "var(--accent-coral)",
                    boxShadow: "var(--shadow-card)",
                  }
                : { color: "var(--text-muted)" }
            }
          >
            <Sun className="h-4 w-4" />
            <span>Day</span>
          </button>
          <button
            type="button"
            onClick={() => onThemeChange("night")}
            aria-pressed={theme === "night"}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all sm:text-sm"
            style={
              theme === "night"
                ? {
                    backgroundColor: "var(--bg-card)",
                    color: "var(--accent-indigo)",
                    boxShadow: "var(--shadow-card)",
                  }
                : { color: "var(--text-muted)" }
            }
          >
            <Moon className="h-4 w-4" />
            <span>Night</span>
          </button>
        </div>
      </div>
    </header>
  );
}
