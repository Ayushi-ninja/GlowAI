"use client";

import { useEffect, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { format } from "date-fns";
import { VoiceDiary } from "@/components/journal/VoiceDiary";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip);

export function VoiceStressCard() {
  const [trend, setTrend] = useState<{ date: string; stress: number }[]>([]);
  const [risk, setRisk] = useState("MEDIUM");
  const [pattern, setPattern] = useState(
    "Your skin reacts to stress with 48hr delay"
  );

  useEffect(() => {
    void fetch("/api/journal/voice")
      .then((r) => r.json())
      .then((d) => {
        if (d.stress_trend) setTrend(d.stress_trend);
        if (d.breakout_risk_tomorrow) setRisk(d.breakout_risk_tomorrow);
        if (d.pattern) setPattern(d.pattern);
      })
      .catch(() => {});
  }, []);

  const chartData = {
    labels: trend.map((t) => {
      try {
        return format(new Date(t.date), "MMM d");
      } catch {
        return "";
      }
    }),
    datasets: [
      {
        label: "Stress",
        data: trend.map((t) => t.stress),
        borderColor: "rgb(201, 132, 122)",
        backgroundColor: "rgba(201, 132, 122, 0.2)",
        tension: 0.35,
      },
    ],
  };

  return (
    <div className="space-y-4">
      <VoiceDiary />
      <div className="rounded-card border border-rose-light bg-white p-5">
        <h3 className="font-display text-lg text-charcoal">Stress trend (30 days)</h3>
        <p className="mt-1 text-sm text-muted">
          Breakout risk tomorrow:{" "}
          <span className="font-medium text-charcoal">{risk}</span>
        </p>
        <p className="mt-1 text-xs text-muted">{pattern}</p>
        <div className="mt-4 h-40">
          {trend.length > 0 ? (
            <Line
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { min: 0, max: 100 } },
              }}
            />
          ) : (
            <p className="text-sm text-muted">Record a voice diary to see your trend.</p>
          )}
        </div>
      </div>
    </div>
  );
}
