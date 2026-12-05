import type { AccentColor } from "./kanban";

export const ACCENT_VARS: Record<
  AccentColor,
  { color: string; soft: string }
> = {
  indigo: {
    color: "var(--accent-indigo)",
    soft: "var(--accent-indigo-soft)",
  },
  coral: {
    color: "var(--accent-coral)",
    soft: "var(--accent-coral-soft)",
  },
  teal: {
    color: "var(--accent-teal)",
    soft: "var(--accent-teal-soft)",
  },
};
