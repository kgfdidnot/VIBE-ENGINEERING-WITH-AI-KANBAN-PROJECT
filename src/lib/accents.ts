import type { AccentColor } from "./kanban";

export const ACCENT_VARS: Record<
  AccentColor,
  { color: string; soft: string; ring: string }
> = {
  primary: {
    color: "var(--accent-primary)",
    soft: "var(--accent-primary-soft)",
    ring: "var(--accent-primary-ring)",
  },
  secondary: {
    color: "var(--accent-secondary)",
    soft: "var(--accent-secondary-soft)",
    ring: "var(--accent-secondary-ring)",
  },
  tertiary: {
    color: "var(--accent-tertiary)",
    soft: "var(--accent-tertiary-soft)",
    ring: "var(--accent-tertiary-ring)",
  },
};
