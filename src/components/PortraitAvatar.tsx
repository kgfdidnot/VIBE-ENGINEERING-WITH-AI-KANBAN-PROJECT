"use client";

import { ACCENT_VARS } from "@/lib/accents";
import { getAssigneeAccent, getInitials, type AccentColor } from "@/lib/kanban";

interface PortraitConfig {
  skin: string;
  hair: string;
  shirt: string;
  hairStyle: "bob" | "short" | "bun" | "curly" | "parted" | "waves" | "fade" | "bangs";
  glasses?: boolean;
}

const PORTRAITS: Record<string, PortraitConfig> = {
  "Maya Lin": {
    skin: "#F3C6A5",
    hair: "#1E293B",
    shirt: "#4338CA",
    hairStyle: "bob",
  },
  "Devon Brooks": {
    skin: "#8D5524",
    hair: "#111827",
    shirt: "#0D9488",
    hairStyle: "fade",
    glasses: true,
  },
  "Priya Nair": {
    skin: "#C68642",
    hair: "#1F2937",
    shirt: "#EA580C",
    hairStyle: "bun",
  },
  "Lucas Meyer": {
    skin: "#F7D5BA",
    hair: "#7C4A2D",
    shirt: "#2563EB",
    hairStyle: "parted",
  },
  "Elena Vance": {
    skin: "#E8B490",
    hair: "#92400E",
    shirt: "#7C3AED",
    hairStyle: "waves",
    glasses: true,
  },
  "Samir Patel": {
    skin: "#B5733C",
    hair: "#111827",
    shirt: "#059669",
    hairStyle: "short",
  },
  "Nadia Cho": {
    skin: "#F5CFAF",
    hair: "#0F172A",
    shirt: "#E11D48",
    hairStyle: "bangs",
  },
  "Marcus Cole": {
    skin: "#6F4324",
    hair: "#090D16",
    shirt: "#D97706",
    hairStyle: "curly",
  },
};

const FALLBACK_PORTRAITS = Object.values(PORTRAITS);

function resolvePortrait(name: string): PortraitConfig | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "Unassigned") return null;
  if (PORTRAITS[trimmed]) return PORTRAITS[trimmed];

  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    hash = (hash * 31 + trimmed.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PORTRAITS[hash % FALLBACK_PORTRAITS.length];
}

interface PortraitAvatarProps {
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
  accentOverride?: AccentColor;
}

const SIZE_CLASSES: Record<NonNullable<PortraitAvatarProps["size"]>, string> = {
  xs: "h-4 w-4 text-[8px]",
  sm: "h-6 w-6 text-[10px]",
  md: "h-7 w-7 text-[11px]",
  lg: "h-8 w-8 text-xs",
};

export function PortraitAvatar({
  name,
  size = "sm",
  accentOverride,
}: PortraitAvatarProps) {
  const accent = ACCENT_VARS[accentOverride ?? getAssigneeAccent(name)];
  const portrait = resolvePortrait(name);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border font-bold ${SIZE_CLASSES[size]}`}
      style={{
        backgroundColor: accent.soft,
        borderColor: accent.ring,
        color: accent.color,
      }}
      aria-hidden="true"
    >
      {portrait ? (
        <svg viewBox="0 0 36 36" className="h-full w-full">
          {/* Shoulders / Shirt */}
          <path
            d="M6 36c0-6.6 5.4-11 12-11s12 4.4 12 11H6z"
            fill={portrait.shirt}
          />
          {/* Neck */}
          <rect x="15" y="21" width="6" height="6" rx="2.5" fill={portrait.skin} />

          {/* Back hair for longer styles */}
          {portrait.hairStyle === "bob" && (
            <path
              d="M9 17c0-6.5 4-11 9-11s9 4.5 9 11v7c0 1.2-1 2-2.2 2H11.2C10 26 9 25.2 9 24v-7z"
              fill={portrait.hair}
            />
          )}
          {portrait.hairStyle === "waves" && (
            <path
              d="M8.5 17c0-6.8 4.2-11.5 9.5-11.5s9.5 4.7 9.5 11.5v8.5c0 1.5-2 2-3.5 1.5H12c-1.5.5-3.5 0-3.5-1.5V17z"
              fill={portrait.hair}
            />
          )}
          {portrait.hairStyle === "bun" && (
            <>
              <circle cx="18" cy="5.5" r="4" fill={portrait.hair} />
              <path
                d="M10 15c0-5.2 3.5-9 8-9s8 3.8 8 9v3H10v-3z"
                fill={portrait.hair}
              />
            </>
          )}
          {portrait.hairStyle === "bangs" && (
            <path
              d="M9.5 16.5c0-6 3.8-10.5 8.5-10.5s8.5 4.5 8.5 10.5v7.5h-17v-7.5z"
              fill={portrait.hair}
            />
          )}

          {/* Face */}
          <ellipse cx="18" cy="15.5" rx="6.6" ry="7.4" fill={portrait.skin} />

          {/* Top hair styles */}
          {portrait.hairStyle === "short" && (
            <path
              d="M11 14c0-4.8 3.1-8 7-8s7 3.2 7 8c-1.2-2-3.4-3-7-3s-5.8 1-7 3z"
              fill={portrait.hair}
            />
          )}
          {portrait.hairStyle === "fade" && (
            <path
              d="M11.3 13.5c.3-4.6 3-7.5 6.7-7.5s6.4 2.9 6.7 7.5c-1.5-1.6-3.7-2.2-6.7-2.2s-5.2.6-6.7 2.2z"
              fill={portrait.hair}
            />
          )}
          {portrait.hairStyle === "parted" && (
            <path
              d="M11 14.5c0-5 3.2-8.5 7.2-8.5 3.8 0 6.8 3.1 6.8 7.8-2.2-1.8-4.5-2.6-7.6-2.4-2.8.2-4.6 1.2-6.4 3.1z"
              fill={portrait.hair}
            />
          )}
          {portrait.hairStyle === "curly" && (
            <path
              d="M11.2 13.8a3.2 3.2 0 0 1 2.6-5.1 3.4 3.4 0 0 1 6.4 0 3.2 3.2 0 0 1 4.6 4.1c.2.5.2 1 .1 1.4-1.6-1.8-4.2-2.7-6.9-2.7-2.8 0-5.2.9-6.8 2.3z"
              fill={portrait.hair}
            />
          )}
          {portrait.hairStyle === "bangs" && (
            <path
              d="M11.2 13.2c.6-4 3.3-6.6 6.8-6.6s6.2 2.6 6.8 6.6H11.2z"
              fill={portrait.hair}
            />
          )}
          {(portrait.hairStyle === "bob" ||
            portrait.hairStyle === "waves" ||
            portrait.hairStyle === "bun") && (
            <path
              d="M11.4 13.4c.7-4 3.2-6.4 6.6-6.4s5.9 2.4 6.6 6.4c-2-1.4-4.2-2.1-6.6-2.1s-4.6.7-6.6 2.1z"
              fill={portrait.hair}
            />
          )}

          {/* Eyes */}
          <circle cx="15.5" cy="15.6" r="0.85" fill="#0F172A" />
          <circle cx="20.5" cy="15.6" r="0.85" fill="#0F172A" />

          {/* Glasses */}
          {portrait.glasses && (
            <g stroke="#1E293B" strokeWidth="0.95" fill="none">
              <rect x="13.2" y="13.9" width="4.4" height="3.2" rx="1" />
              <rect x="18.4" y="13.9" width="4.4" height="3.2" rx="1" />
              <line x1="17.6" y1="15.4" x2="18.4" y2="15.4" />
            </g>
          )}

          {/* Subtle smile */}
          <path
            d="M15.8 18.8c.7.9 3.7.9 4.4 0"
            stroke="#7C2D12"
            strokeWidth="1.05"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </span>
  );
}
