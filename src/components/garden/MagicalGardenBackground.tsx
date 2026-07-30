"use client";

import dynamic from "next/dynamic";

const MagicalGardenCanvas = dynamic(
  () => import("./MagicalGardenCanvas").then((m) => m.MagicalGardenCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 35%, #f7d6ea 0%, #d9c2f5 42%, #3a2048 80%, #1a1020 100%)",
        }}
        aria-hidden
      />
    ),
  }
);

/** Full-bleed WebGL enchanted garden (Three.js / R3F). */
export function MagicalGardenBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 min-h-full w-full">
      <MagicalGardenCanvas />
    </div>
  );
}
