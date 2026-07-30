"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/**
 * Additive coolness only — spotlight, scroll glow, ambient orbs, back-to-top.
 * Does not change layout, palette, or typography of existing pages.
 */
export function CoolAtmosphere() {
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onMq = () => setReduced(mq.matches);
    mq.addEventListener("change", onMq);

    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const p = max > 0 ? (doc.scrollTop / max) * 100 : 0;
      setProgress(p);
      setShowTop(doc.scrollTop > 480);
    };

    const onMove = (e: MouseEvent) => {
      if (mq.matches) return;
      document.documentElement.style.setProperty("--glow-x", `${e.clientX}px`);
      document.documentElement.style.setProperty("--glow-y", `${e.clientY}px`);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      mq.removeEventListener("change", onMq);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <>
      {/* Cursor spotlight */}
      {!reduced && <div className="cool-spotlight" aria-hidden />}

      {/* Ambient floating orbs */}
      {!reduced && (
        <div className="cool-orbs" aria-hidden>
          <span className="cool-orb cool-orb-a" />
          <span className="cool-orb cool-orb-b" />
          <span className="cool-orb cool-orb-c" />
        </div>
      )}

      {/* Soft film grain */}
      <div className="cool-grain" aria-hidden />

      {/* Scroll progress */}
      <div className="cool-progress" aria-hidden>
        <div className="cool-progress-fill" style={{ width: `${progress}%` }} />
      </div>

      {/* Back to top */}
      <button
        type="button"
        aria-label="Back to top"
        className={`cool-top ${showTop ? "cool-top-visible" : ""}`}
        onClick={() => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </>
  );
}
