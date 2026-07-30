"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const STEPS = [
  "Loading Sera into memory…",
  "Reading your skin type and concerns…",
  "Picking India-available products…",
  "Building a compact AM + PM routine…",
  "Almost there — finishing your glow card…",
];

/** Rotating status copy while the quiz waits on local Ollama. */
export function GeneratingStatus() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % STEPS.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative mx-auto max-w-2xl overflow-hidden px-6 py-16 text-center">
      <div className="sparkle-field" aria-hidden>
        <span className="sparkle" style={{ top: "20%", left: "22%" }} />
        <span
          className="sparkle"
          style={{ top: "35%", left: "70%", animationDelay: "0.8s" }}
        />
        <span
          className="sparkle"
          style={{ top: "60%", left: "40%", animationDelay: "1.4s" }}
        />
      </div>
      <div className="relative">
        <div className="aura-pulse relative mx-auto mb-6 h-20 w-20 overflow-hidden rounded-full border-2 border-inverse">
          <Image src="/sera-avatar.png" alt="Sera" fill className="object-cover" />
        </div>
        <h2 className="mb-2 font-display text-2xl text-charcoal">
          Sera is weaving your glow card…
        </h2>
        <p className="min-h-[2.5rem] text-sm text-muted transition-opacity">
          {STEPS[index]}
        </p>
        <p className="mt-3 text-xs text-muted">
          First run can take longer while Ollama loads the model. Keep this tab open.
        </p>
        <div className="constellation-track mx-auto mt-8 max-w-xs">
          <div
            className="constellation-fill animate-pulse"
            style={{ width: `${28 + index * 14}%` }}
          />
        </div>
      </div>
    </div>
  );
}
