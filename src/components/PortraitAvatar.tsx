import { ACCENT_VARS } from "@/lib/accents";
import { getAssigneeAccent, getInitials, type AccentColor } from "@/lib/kanban";

interface PortraitAvatarProps {
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
  accentOverride?: AccentColor;
}

const SIZE_CLASSES = {
  xs: "h-4 w-4 text-[8px]",
  sm: "h-6 w-6 text-[10px]",
  md: "h-7 w-7 text-[11px]",
  lg: "h-8 w-8 text-xs",
};

export function PortraitAvatar({ name, size = "sm", accentOverride }: PortraitAvatarProps) {
  const accent = ACCENT_VARS[accentOverride ?? getAssigneeAccent(name)];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-semibold ${SIZE_CLASSES[size]}`}
      style={{ backgroundColor: accent.soft, borderColor: accent.ring, color: accent.color }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
