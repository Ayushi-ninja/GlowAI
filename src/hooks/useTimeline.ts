"use client";

import { useCallback, useState } from "react";

export function useTimeline() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTimeline = useCallback(async (city?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = city ? `?city=${encodeURIComponent(city)}` : "";
      const res = await fetch(`/api/timeline${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load timeline");
      return data;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load timeline";
      setError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const addEvent = useCallback(
    async (payload: {
      event_type: string;
      event_date?: string;
      event_data?: Record<string, unknown>;
      skin_rating?: number;
      weather_data?: Record<string, unknown>;
      aqi_data?: Record<string, unknown>;
    }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/timeline", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to add event");
        return data.event;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to add event";
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getPrediction = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/timeline/predict", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Prediction failed");
      return data.prediction;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Prediction failed";
      setError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /** Auto-log weather/pollution on app open (idempotent per day via API). */
  const logDailyWeather = useCallback(async (city?: string) => {
    try {
      await fetch(`/api/timeline${city ? `?city=${encodeURIComponent(city)}` : ""}`);
    } catch {
      /* ignore */
    }
  }, []);

  return { loading, error, fetchTimeline, addEvent, getPrediction, logDailyWeather };
}
