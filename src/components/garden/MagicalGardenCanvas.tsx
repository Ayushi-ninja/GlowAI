"use client";

import { Component, type ReactNode, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { MagicalGardenScene } from "./MagicalGardenScene";

class GardenErrorBoundary extends Component<
  { children: ReactNode },
  { error: string | null }
> {
  state: { error: string | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message || "WebGL error" };
  }

  componentDidCatch(error: Error) {
    console.error("[MagicalGarden]", error);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background:
              "radial-gradient(ellipse at 50% 35%, #f7d6ea 0%, #d9c2f5 42%, #3a2048 80%, #1a1020 100%)",
          }}
        >
          <p className="rounded-full bg-black/40 px-4 py-2 text-xs text-white/80">
            3D garden unavailable — enable hardware acceleration
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function MagicalGardenCanvas() {
  const [mounted, setMounted] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    // Defer one frame so React Strict Mode remount doesn't kill the GL context
    const id = window.requestAnimationFrame(() => setMounted(true));
    try {
      const c = document.createElement("canvas");
      const gl =
        c.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
        c.getContext("webgl", { failIfMajorPerformanceCaveat: false });
      setWebglOk(!!gl);
    } catch {
      setWebglOk(false);
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => {
      window.cancelAnimationFrame(id);
      mq.removeEventListener("change", onChange);
    };
  }, []);

  if (!mounted) {
    return (
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 35%, #f7d6ea 0%, #d9c2f5 42%, #3a2048 80%, #1a1020 100%)",
        }}
        aria-hidden
      />
    );
  }

  if (!webglOk) {
    return (
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 35%, #f7d6ea 0%, #d9c2f5 42%, #3a2048 80%, #1a1020 100%)",
        }}
      >
        <p className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-4 py-2 text-xs text-white/80">
          WebGL not available in this browser
        </p>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 h-full w-full overflow-hidden" aria-hidden>
      <GardenErrorBoundary>
        <Canvas
          className="absolute inset-0 h-full w-full"
          dpr={[1, 1.75]}
          camera={{ position: [0.15, 1.55, 4.2], fov: 42, near: 0.1, far: 100 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: false,
            preserveDrawingBuffer: true,
          }}
          resize={{ scroll: false, debounce: 0 }}
          onCreated={({ gl }) => {
            gl.setClearColor(new THREE.Color("#24122f"), 1);
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.2;
          }}
        >
          <MagicalGardenScene reduceMotion={reduceMotion} />
        </Canvas>
      </GardenErrorBoundary>

      {/* Light wash — garden stays readable behind glass copy */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          zIndex: 2,
          background:
            "linear-gradient(90deg, rgba(26,16,32,0.12) 0%, transparent 48%), linear-gradient(180deg, transparent 72%, rgba(250,247,242,0.12) 100%)",
        }}
      />
    </div>
  );
}
