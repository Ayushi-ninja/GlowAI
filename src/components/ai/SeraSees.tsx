"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeSkinZones } from "@/lib/skin-zones";
import { toast } from "sonner";

const MODEL_URL =
  "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights";

export function SeraSees({ compact = false }: { compact?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState("Position your face in frame…");
  const [scores, setScores] = useState<Record<string, number> | null>(null);
  const [active, setActive] = useState(false);
  const lastPostRef = useRef(0);
  const rafRef = useRef(0);

  const cameraEnabled =
    typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_ENABLE_CAMERA !== "false";

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    const v = videoRef.current;
    const stream = v?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (v) v.srcObject = null;
    setActive(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const loop = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(() => void loop());
      return;
    }

    const faceapi = await import("face-api.js");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const detection = await faceapi.detectSingleFace(
      video,
      new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.4 })
    );

    if (detection) {
      const box = detection.box;
      ctx.strokeStyle = "rgba(201,132,122,0.9)";
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      const zoneScores = analyzeSkinZones(canvas, {
        box: {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
        },
      });
      setScores(zoneScores);

      const now = Date.now();
      if (now - lastPostRef.current > 2800) {
        lastPostRef.current = now;
        void fetch("/api/skin/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zone_scores: zoneScores }),
        })
          .then((r) => r.json())
          .then((d) => {
            if (d.tip) setTip(d.tip);
          })
          .catch(() => {});
      }
    }

    rafRef.current = requestAnimationFrame(() => void loop());
  }, []);

  const start = async () => {
    if (!cameraEnabled) {
      toast.error("Camera disabled — set NEXT_PUBLIC_ENABLE_CAMERA=true");
      return;
    }
    try {
      const faceapi = await import("face-api.js");
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
      // tfjs side-effect load
      await import("@tensorflow/tfjs");
      setReady(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
      rafRef.current = requestAnimationFrame(() => void loop());
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not start camera / face model"
      );
    }
  };

  const saveWeekly = async () => {
    if (!scores) return;
    const res = await fetch("/api/skin/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ zone_scores: scores, save_weekly: true }),
    });
    if (res.ok) toast.success("Weekly scan saved");
    else toast.error("Could not save scan");
  };

  return (
    <div
      className={
        compact
          ? "rounded-card border border-rose-light bg-white p-4"
          : "rounded-card border border-rose-light bg-white p-5"
      }
    >
      <h3 className="font-display text-xl text-charcoal">Sera Sees</h3>
      <p className="mt-1 text-xs text-muted">
        Zone scores only leave your device — never the photo.
      </p>

      <div className="relative mt-3 overflow-hidden rounded-lg bg-charcoal/90">
        <video ref={videoRef} muted playsInline className="w-full" />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        {active && (
          <div className="absolute bottom-3 left-3 right-3 rounded-lg bg-black/55 px-3 py-2 text-sm text-white backdrop-blur">
            {tip}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!active ? (
          <button
            type="button"
            onClick={start}
            className="rounded-full bg-rose px-4 py-2 text-sm text-inverse"
          >
            Open camera
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={stop}
              className="rounded-full border border-rose-light px-4 py-2 text-sm"
            >
              Stop
            </button>
            <button
              type="button"
              onClick={saveWeekly}
              className="rounded-full border border-rose px-4 py-2 text-sm text-rose"
            >
              Save weekly scan
            </button>
          </>
        )}
      </div>
      {scores && (
        <p className="mt-2 text-xs text-muted">
          Oil {scores.oiliness} · Red {scores.redness} · Texture {scores.texture} ·
          Hydration {scores.hydration}
          {ready ? "" : ""}
        </p>
      )}
    </div>
  );
}
