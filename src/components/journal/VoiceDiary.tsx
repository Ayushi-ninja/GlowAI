"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeStress } from "@/lib/voice/stress-analyze";
import { speak, isSpeechSynthesisSupported } from "@/lib/voice/sera-voice";
import { toast } from "sonner";

type Insight = {
  compassionate_response?: string;
  skin_risk_tomorrow?: string;
  emotional_state?: string;
};

export function VoiceDiary() {
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [levels, setLevels] = useState<number[]>([]);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stopWave = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    analyserRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close();
    audioCtxRef.current = null;
  }, []);

  useEffect(() => () => stopWave(), [stopWave]);

  const drawWave = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    const step = Math.floor(data.length / 32);
    const next: number[] = [];
    for (let i = 0; i < 32; i++) {
      next.push(Math.abs(data[i * step] - 128) / 128);
    }
    setLevels(next);
    rafRef.current = requestAnimationFrame(drawWave);
  }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;
      drawWave();

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        stopWave();
        await processBlob(blob);
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      toast.error("Microphone permission needed");
    }
  };

  const stop = () => {
    mediaRef.current?.stop();
    setRecording(false);
  };

  const processBlob = async (blob: Blob) => {
    setLoading(true);
    try {
      const arrayBuf = await blob.arrayBuffer();
      const decodeCtx = new AudioContext();
      const audioBuffer = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
      await decodeCtx.close();
      const { stress_score, audio_features } = analyzeStress(audioBuffer);

      const form = new FormData();
      form.append("audio", blob, "diary.webm");
      form.append("stress_score", String(stress_score));
      form.append("audio_features", JSON.stringify(audio_features));

      const res = await fetch("/api/journal/voice", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setInsight(json.insight);
      if (json.speak_text && isSpeechSynthesisSupported()) {
        speak(json.speak_text);
      }
      toast.success("Voice diary saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-card border border-rose-light bg-white p-5">
      <h3 className="font-display text-xl text-charcoal">Voice diary</h3>
      <p className="mt-1 text-sm text-muted">
        Record how you feel — Sera estimates stress from your voice (on-device) and
        replies with care.
      </p>

      <div className="mt-4 flex h-12 items-end gap-0.5">
        {(levels.length ? levels : Array.from({ length: 32 }, () => 0.08)).map(
          (v, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm bg-rose transition-all"
              style={{ height: `${Math.max(8, v * 48)}px`, opacity: recording ? 1 : 0.35 }}
            />
          )
        )}
      </div>

      <div className="mt-4 flex gap-3">
        {!recording ? (
          <button
            type="button"
            onClick={start}
            disabled={loading}
            className="rounded-full bg-rose px-5 py-2 text-sm text-inverse hover:bg-rose-dark"
          >
            {loading ? "Analyzing…" : "Record"}
          </button>
        ) : (
          <button
            type="button"
            onClick={stop}
            className="rounded-full bg-charcoal px-5 py-2 text-sm text-inverse"
          >
            Stop
          </button>
        )}
      </div>

      {insight && (
        <div className="mt-4 rounded-lg bg-cream p-4 text-sm text-charcoal">
          <p className="font-medium">
            Breakout risk tomorrow: {insight.skin_risk_tomorrow || "—"}
          </p>
          <p className="mt-2 text-muted">{insight.compassionate_response}</p>
        </div>
      )}
    </div>
  );
}
