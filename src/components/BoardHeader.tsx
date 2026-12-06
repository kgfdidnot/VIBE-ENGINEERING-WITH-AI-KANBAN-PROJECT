"use client";

import { Columns3, Moon, Plus, Rows3, Sun } from "lucide-react";
import { ACCENT_VARS } from "@/lib/accents";
import {
  THEME_PALETTES,
  type AccentColor,
  type BoardLayout,
  type ThemeMode,
  type ThemePalette,
} from "@/lib/kanban";
import { PortraitAvatar } from "./PortraitAvatar";

interface TeamMemberSummary {
  name: string;
  count: number;
  accent: AccentColor;
}

interface BoardHeaderProps {
  theme: ThemeMode;
  palette: ThemePalette;
  layout: BoardLayout;
  onThemeChange: (theme: ThemeMode) => void;
  onPaletteChange: (palette: ThemePalette) => void;
  onLayoutChange: (layout: BoardLayout) => void;
  totalCards: number;
  doneCards: number;
  teamMembers: TeamMemberSummary[];
  highlightedMember: string | null;
  onToggleMember: (name: string) => void;
  onNewTask: () => void;
  onSignOut?: () => void;
}

export function BoardHeader({
  theme,
  palette,
  layout,
  onThemeChange,
  onPaletteChange,
  onLayoutChange,
  totalCards,
  doneCards,
  teamMembers,
  highlightedMember,
  onToggleMember,
  onNewTask,
  onSignOut,
}: BoardHeaderProps) {
  const completionPct =
    totalCards === 0 ? 0 : Math.round((doneCards / totalCards) * 100);

  return (
    <header
      className="sticky top-0 z-20 border-b backdrop-blur-xl"
      style={{
        backgroundColor: "var(--bg-header)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div
        className="h-[3px] w-full"
        style={{
          background:
            "linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-tertiary) 50%, var(--accent-secondary) 100%)",
        }}
        aria-hidden="true"
      />

      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-md ring-1 ring-white/20"
            style={{
              background:
                "linear-gradient(135deg, var(--accent-primary), var(--accent-tertiary))",
            }}
            aria-hidden="true"
          >
            <Columns3 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                ORISIS
              </h1>
              <span
                className="rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: "var(--accent-primary-soft)",
                  borderColor: "var(--accent-primary-ring)",
                  color: "var(--accent-primary)",
                }}
              >
                {totalCards} {totalCards === 1 ? "task" : "tasks"}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-3">
              <p
                className="text-xs font-medium"
                style={{ color: "var(--text-muted)" }}
              >
                Product Delivery Board
              </p>
              <div
                className="hidden items-center gap-2 sm:flex"
                title={`${doneCards} of ${totalCards} tasks in final column (${completionPct}%)`}
              >
                <div
                  className="h-1.5 w-20 overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--bg-column)" }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${completionPct}%`,
                      background:
                        "linear-gradient(90deg, var(--accent-primary), var(--accent-tertiary))",
                    }}
                  />
                </div>
                <span
                  className="text-[11px] font-semibold tabular-nums"
                  style={{ color: "var(--text-muted)" }}
                >
                  {completionPct}% done
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {onSignOut && <button type="button" onClick={onSignOut} className="rounded-lg border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>Sign out</button>}
          {teamMembers.length > 0 && (
            <div
              role="group"
              aria-label="Spotlight team member"
              className="hidden items-center gap-1 rounded-xl border px-2 py-1 xl:flex"
              style={{
                backgroundColor: "var(--bg-column)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {teamMembers.map((member) => {
                const accent = ACCENT_VARS[member.accent];
                const active = highlightedMember === member.name;
                return (
                  <button
                    key={member.name}
                    type="button"
                    onClick={() => onToggleMember(member.name)}
                    aria-pressed={active}
                    aria-label={`Spotlight ${member.name} (${member.count})`}
                    title={`${member.name} (${member.count} ${
                      member.count === 1 ? "task" : "tasks"
                    })`}
                    className="rounded-full p-0.5 transition-transform hover:scale-110"
                    style={
                      active
                        ? {
                            boxShadow: `0 0 0 2px ${accent.color}`,
                          }
                        : undefined
                    }
                  >
                    <PortraitAvatar
                      name={member.name}
                      size="md"
                      accentOverride={member.accent}
                    />
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={onNewTask}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 sm:text-sm"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Plus className="h-4 w-4" />
            <span>New task</span>
          </button>

          <div
            role="group"
            aria-label="Board layout"
            className="inline-flex items-center rounded-xl border p-1"
            style={{
              backgroundColor: "var(--bg-column)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              type="button"
              onClick={() => onLayoutChange("horizontal")}
              aria-pressed={layout === "horizontal"}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3"
              style={
                layout === "horizontal"
                  ? {
                      backgroundColor: "var(--bg-card)",
                      color: "var(--accent-primary)",
                      boxShadow: "var(--shadow-card)",
                    }
                  : { color: "var(--text-muted)" }
              }
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Horizontal</span>
            </button>
            <button
              type="button"
              onClick={() => onLayoutChange("vertical")}
              aria-pressed={layout === "vertical"}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3"
              style={
                layout === "vertical"
                  ? {
                      backgroundColor: "var(--bg-card)",
                      color: "var(--accent-primary)",
                      boxShadow: "var(--shadow-card)",
                    }
                  : { color: "var(--text-muted)" }
              }
            >
              <Rows3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Vertical</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Color palette"
            className="inline-flex items-center gap-1 rounded-xl border p-1.5"
            style={{
              backgroundColor: "var(--bg-column)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {THEME_PALETTES.map((item) => {
              const selected = palette === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPaletteChange(item.id)}
                  aria-pressed={selected}
                  aria-label={`Palette ${item.label}`}
                  title={`${item.label} theme`}
                  className="flex h-6 w-6 items-center justify-center rounded-lg transition-transform hover:scale-105"
                  style={
                    selected
                      ? {
                          backgroundColor: "var(--bg-card)",
                          boxShadow: "var(--shadow-card)",
                        }
                      : undefined
                  }
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: item.swatch }}
                  />
                </button>
              );
            })}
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
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 sm:text-sm"
              style={
                theme === "day"
                  ? {
                      backgroundColor: "var(--bg-card)",
                      color: "var(--accent-secondary)",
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
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 sm:text-sm"
              style={
                theme === "night"
                  ? {
                      backgroundColor: "var(--bg-card)",
                      color: "var(--accent-primary)",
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
      </div>
    </header>
  );
}
