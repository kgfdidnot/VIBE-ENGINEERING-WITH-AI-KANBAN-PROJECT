"use client";

const STARS = [
  { x: 6, y: 9, r: 1.1, group: "a" },
  { x: 14, y: 18, r: 0.8, group: "b" },
  { x: 21, y: 7, r: 1.3, group: "c" },
  { x: 29, y: 24, r: 0.9, group: "a" },
  { x: 37, y: 12, r: 1.2, group: "b" },
  { x: 44, y: 5, r: 0.85, group: "c" },
  { x: 52, y: 19, r: 1.15, group: "a" },
  { x: 61, y: 9, r: 1.4, group: "b" },
  { x: 68, y: 27, r: 0.9, group: "c" },
  { x: 76, y: 14, r: 1.25, group: "a" },
  { x: 84, y: 6, r: 1.0, group: "b" },
  { x: 92, y: 21, r: 1.35, group: "c" },
  { x: 9, y: 38, r: 1.0, group: "b" },
  { x: 18, y: 49, r: 1.2, group: "c" },
  { x: 26, y: 34, r: 0.85, group: "a" },
  { x: 34, y: 56, r: 1.1, group: "b" },
  { x: 47, y: 42, r: 0.95, group: "c" },
  { x: 58, y: 35, r: 1.3, group: "a" },
  { x: 66, y: 52, r: 0.85, group: "b" },
  { x: 79, y: 41, r: 1.15, group: "c" },
  { x: 89, y: 48, r: 1.0, group: "a" },
  { x: 95, y: 33, r: 0.9, group: "b" },
  { x: 11, y: 69, r: 1.2, group: "c" },
  { x: 24, y: 78, r: 0.9, group: "a" },
  { x: 39, y: 71, r: 1.3, group: "b" },
  { x: 53, y: 84, r: 0.85, group: "c" },
  { x: 63, y: 68, r: 1.1, group: "a" },
  { x: 74, y: 79, r: 1.25, group: "b" },
  { x: 86, y: 72, r: 0.95, group: "c" },
  { x: 94, y: 87, r: 1.15, group: "a" },
  { x: 5, y: 91, r: 0.85, group: "b" },
  { x: 42, y: 93, r: 1.05, group: "c" },
] as const;

export function NightSky() {
  return (
    <div className="sky-backdrop" aria-hidden="true">
      <div className="sky-day-glow" />
      <div className="sky-night-glow" />
      <svg
        className="sky-stars"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {STARS.map((star, index) => (
          <circle
            key={index}
            cx={star.x}
            cy={star.y}
            r={star.r * 0.14}
            className={`sky-star sky-star-${star.group}`}
          />
        ))}
      </svg>
    </div>
  );
}
