"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

type Point = { date: string; rating: number | null; aqi?: number | null };

export function TimelineChart({ points }: { points: Point[] }) {
  const labels = points.map((p) => p.date);
  const ratings = points.map((p) => p.rating);
  const aqi = points.map((p) => (p.aqi != null ? p.aqi : null));

  return (
    <div className="h-72 w-full rounded-card border border-rose-light bg-white p-4">
      <Line
        data={{
          labels,
          datasets: [
            {
              label: "Skin rating",
              data: ratings,
              borderColor: "rgb(201, 132, 122)",
              backgroundColor: "rgba(201, 132, 122, 0.15)",
              tension: 0.35,
              spanGaps: true,
              yAxisID: "y",
              fill: true,
            },
            {
              label: "AQI (1–5)",
              data: aqi,
              borderColor: "rgb(184, 147, 90)",
              backgroundColor: "transparent",
              tension: 0.2,
              spanGaps: true,
              yAxisID: "y1",
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { position: "top" },
            title: { display: false },
          },
          scales: {
            y: {
              min: 1,
              max: 5,
              title: { display: true, text: "Skin" },
            },
            y1: {
              position: "right",
              min: 1,
              max: 5,
              grid: { drawOnChartArea: false },
              title: { display: true, text: "AQI" },
            },
          },
        }}
      />
    </div>
  );
}
