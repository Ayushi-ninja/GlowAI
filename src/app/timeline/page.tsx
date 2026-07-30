"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useTimeline } from "@/hooks/useTimeline";
import { TimelineChart } from "@/components/timeline/TimelineChart";
import { toast } from "sonner";

type Prediction = {
  prediction_30?: { condition?: string; confidence?: number; key_factors?: string[] };
  prediction_60?: { condition?: string; confidence?: number; key_factors?: string[] };
  prediction_90?: { condition?: string; confidence?: number; key_factors?: string[] };
  biggest_trigger?: string;
  best_day_for_skin?: string;
  warning?: string | null;
  biography?: string;
};

export default function TimelinePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { fetchTimeline, addEvent, getPrediction, logDailyWeather, loading } = useTimeline();
  const [events, setEvents] = useState<any[]>([]);
  const [photos, setPhotos] = useState<any[]>([]);
  const [correlations, setCorrelations] = useState<any>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [rating, setRating] = useState(3);
  const [note, setNote] = useState("");
  const [city, setCity] = useState("Delhi");

  const load = async () => {
    const data = await fetchTimeline(city);
    if (!data) return;
    setEvents(data.events || []);
    setPhotos(data.photos || []);
    setCorrelations(data.weatherCorrelations);
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth");
      return;
    }
    if (user) {
      void logDailyWeather(city);
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const chartPoints = useMemo(() => {
    const byDate = new Map<string, { date: string; rating: number | null; aqi: number | null }>();
    for (const e of events) {
      const cur = byDate.get(e.event_date) || {
        date: e.event_date,
        rating: null,
        aqi: null,
      };
      if (typeof e.skin_rating === "number") cur.rating = e.skin_rating;
      const aqi = Number(e.aqi_data?.aqi);
      if (!Number.isNaN(aqi) && aqi > 0) cur.aqi = aqi;
      byDate.set(e.event_date, cur);
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [events]);

  const saveToday = async () => {
    const event = await addEvent({
      event_type: "user_note",
      skin_rating: rating,
      event_data: { note },
      weather_data: correlations?.today || {},
      aqi_data: { aqi: correlations?.today?.aqi },
    });
    if (event) {
      toast.success("Logged to your Skin DNA timeline");
      setNote("");
      void load();
    }
  };

  const runPredict = async () => {
    const p = await getPrediction();
    if (p) {
      setPrediction(p);
      toast.success("Sera predicted your skin trajectory");
    } else {
      toast.error("Prediction failed — is Ollama running?");
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Loading timeline…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">Skin DNA</p>
            <h1 className="mt-1 font-display text-4xl text-charcoal">Your Skin Timeline</h1>
            <p className="mt-2 text-sm text-muted">
              Ratings, weather, and product shifts — with Sera’s 30/60/90 day forecast.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-full border border-rose-light px-4 py-2 text-sm"
              placeholder="City"
            />
            <Button variant="outline" onClick={() => void load()} disabled={loading}>
              Refresh
            </Button>
            <Button onClick={() => void runPredict()} disabled={loading}>
              Predict
            </Button>
          </div>
        </div>

        <TimelineChart points={chartPoints} />

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-card border border-rose-light bg-white p-4">
            <p className="text-xs text-muted">Avg rating</p>
            <p className="font-display text-3xl text-charcoal">
              {correlations?.avg_rating ? Number(correlations.avg_rating).toFixed(1) : "—"}
            </p>
          </div>
          <div className="rounded-card border border-rose-light bg-white p-4">
            <p className="text-xs text-muted">High AQI days</p>
            <p className="font-display text-3xl text-charcoal">
              {correlations?.high_aqi_days ?? 0}
            </p>
          </div>
          <div className="rounded-card border border-rose-light bg-white p-4">
            <p className="text-xs text-muted">Today</p>
            <p className="text-sm text-charcoal">
              {correlations?.today
                ? `${correlations.today.temp}°C · AQI ${correlations.today.aqi} · ${correlations.today.condition}`
                : "Set OPENWEATHER_API_KEY for live weather"}
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-card border border-rose-light bg-white p-6">
          <h2 className="font-display text-2xl text-charcoal">Log today</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`h-10 w-10 rounded-full text-sm ${
                  rating === n ? "bg-rose text-inverse" : "bg-rose-light text-charcoal"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Optional note (breakout, new product…)"
            className="mt-4 w-full rounded-2xl border border-rose-light px-4 py-3 text-sm"
          />
          <Button className="mt-3" onClick={() => void saveToday()} disabled={loading}>
            Save to timeline
          </Button>
        </section>

        <section className="mt-8 rounded-card border border-rose-light bg-white p-6">
          <h2 className="font-display text-2xl text-charcoal">Your skin biography</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {prediction?.biography ||
              "Run Predict to let Sera narrate patterns across your ratings, weather, and products."}
          </p>
          {prediction?.biggest_trigger && (
            <p className="mt-3 text-sm text-charcoal">
              Biggest trigger: <span className="text-rose">{prediction.biggest_trigger}</span>
            </p>
          )}
        </section>

        {prediction && (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {(
              [
                ["30 days", prediction.prediction_30],
                ["60 days", prediction.prediction_60],
                ["90 days", prediction.prediction_90],
              ] as const
            ).map(([label, card]) => (
              <article
                key={label}
                className="rounded-card border border-rose-light bg-white p-5"
              >
                <p className="text-xs uppercase tracking-[0.16em] text-gold">{label}</p>
                <h3 className="mt-2 font-display text-xl text-charcoal">
                  {card?.condition || "—"}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Confidence {Math.round((card?.confidence || 0) * 100)}%
                </p>
                <ul className="mt-3 space-y-1 text-xs text-muted">
                  {(card?.key_factors || []).slice(0, 3).map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}

        {prediction?.warning && (
          <p className="mt-4 rounded-2xl bg-rose-light px-4 py-3 text-sm text-rose-dark">
            {prediction.warning}
          </p>
        )}

        <div className="mt-8 flex flex-wrap gap-3 text-sm">
          <Link href="/journal" className="text-rose hover:underline">
            Daily journal →
          </Link>
          <Link href="/dashboard" className="text-muted hover:text-charcoal">
            Dashboard
          </Link>
          <span className="text-muted">{photos.length} progress photos linked</span>
        </div>
      </div>
    </div>
  );
}
