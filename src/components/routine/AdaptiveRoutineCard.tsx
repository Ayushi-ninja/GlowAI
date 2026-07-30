"use client";

import { useEffect, useState } from "react";
import { CloudSun } from "lucide-react";
import { Button } from "@/components/ui/button";

type Adaptation = {
  routine_changes?: {
    step: string;
    original_product: string;
    adapted_product: string;
    reason: string;
  }[];
  add_steps?: { step: string; product: string; reason: string }[];
  remove_steps?: { step: string; reason: string }[];
  weather_alert?: string | null;
  pollution_protection_score?: number;
  today_tip?: string;
};

export function AdaptiveRoutineCard({
  city = "Delhi",
  routineId,
}: {
  city?: string;
  routineId?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [weather, setWeather] = useState<any>(null);
  const [adaptation, setAdaptation] = useState<Adaptation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/routine/adaptive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, routineId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setWeather(data.weather);
      setAdaptation(data.adaptation);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to adapt routine");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, routineId]);

  return (
    <div className="rounded-card border border-rose-light bg-white p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-charcoal">Today’s climate routine</h2>
          <p className="mt-1 text-sm text-muted">
            Sera adapts your steps for weather and air quality.
          </p>
        </div>
        <CloudSun className="h-6 w-6 text-gold" />
      </div>

      {weather && (
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 text-xs text-charcoal">
          {weather.city}: {weather.temp}°C · humidity {weather.humidity}% · AQI{" "}
          {weather.aqi}/5 · {weather.condition}
        </div>
      )}

      {loading && <p className="text-sm text-muted">Sera is updating your routine…</p>}
      {error && (
        <div className="text-sm text-rose-dark">
          {error}{" "}
          <Button size="sm" variant="outline" className="ml-2" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      {adaptation && (
        <div className="space-y-3 text-sm">
          <p className="text-charcoal">{adaptation.today_tip}</p>
          {adaptation.weather_alert && (
            <p className="rounded-xl bg-rose-light px-3 py-2 text-rose-dark">
              {adaptation.weather_alert}
            </p>
          )}
          <p className="text-xs text-muted">
            Pollution protection score: {adaptation.pollution_protection_score ?? "—"}
          </p>
          {(adaptation.routine_changes || []).map((c, i) => (
            <div key={i} className="rounded-xl border border-gold/40 bg-cream px-3 py-2">
              <span className="text-gold">Changed</span> {c.step}: {c.original_product} →{" "}
              {c.adapted_product}
              <p className="text-xs text-muted">{c.reason}</p>
            </div>
          ))}
          {(adaptation.add_steps || []).map((c, i) => (
            <div key={`a-${i}`} className="rounded-xl border border-sage/40 bg-sage-light/40 px-3 py-2">
              <span className="text-sage-dark">Added</span> {c.step}: {c.product}
              <p className="text-xs text-muted">{c.reason}</p>
            </div>
          ))}
          {(adaptation.remove_steps || []).map((c, i) => (
            <div key={`r-${i}`} className="rounded-xl bg-rose-light/50 px-3 py-2 text-muted">
              Skip {c.step}: {c.reason}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
