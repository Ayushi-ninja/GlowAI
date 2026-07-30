"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

type Oracle = {
  oracle_text?: string;
  forecast?: Array<{ day: string; rating: number }>;
  warning?: string;
  celebration?: string;
  mantra?: string;
  tip?: string;
};

function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    setShown("");
    let i = 0;
    const id = window.setInterval(() => {
      i++;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [text]);
  return <p className="text-lg leading-relaxed text-[#e8e4f0]">{shown}</p>;
}

export function SeraOracle({
  open,
  onClose,
  oracle,
}: {
  open: boolean;
  onClose: () => void;
  oracle: Oracle | null;
}) {
  const chartData = useMemo(() => {
    const forecast = oracle?.forecast || [];
    return {
      labels: forecast.map((f) => f.day),
      datasets: [
        {
          data: forecast.map((f) => f.rating),
          backgroundColor: "rgba(124, 92, 191, 0.65)",
          borderRadius: 6,
        },
      ],
    };
  }, [oracle]);

  const share = async () => {
    const text = `My Glow Oracle\n\n${oracle?.oracle_text || ""}\n\nMantra: ${oracle?.mantra || ""}\n— GlowAI`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Glow Oracle", text });
        return;
      } catch {
        /* ignore */
      }
    }
    await navigator.clipboard.writeText(text);
  };

  return (
    <AnimatePresence>
      {open && oracle && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0a0a0f]/95 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {Array.from({ length: 24 }).map((_, i) => (
              <motion.span
                key={i}
                className="absolute h-1 w-1 rounded-full bg-white/40"
                style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%` }}
                animate={{ y: [0, -20, 0], opacity: [0.2, 0.8, 0.2] }}
                transition={{ duration: 4 + (i % 5), repeat: Infinity }}
              />
            ))}
          </div>

          <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-gradient-to-b from-[#14121c] to-[#0a0a0f] p-6 shadow-2xl">
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 text-sm text-white/60"
            >
              Close
            </button>
            <p className="text-xs uppercase tracking-[0.3em] text-[#7c5cbf]">
              Glow Oracle
            </p>
            <div className="mt-4">
              <Typewriter text={oracle.oracle_text || ""} />
            </div>
            {!!oracle.forecast?.length && (
              <div className="mt-6 h-36">
                <Bar
                  data={chartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { ticks: { color: "#a898c8" }, grid: { display: false } },
                      y: {
                        min: 0,
                        max: 10,
                        ticks: { color: "#a898c8" },
                        grid: { color: "rgba(255,255,255,0.06)" },
                      },
                    },
                  }}
                />
              </div>
            )}
            <p className="mt-6 text-center font-display text-2xl text-[#e8e4f0]">
              {oracle.mantra}
            </p>
            <p className="mt-2 text-center text-xs text-white/50">
              {oracle.warning} · {oracle.celebration}
            </p>
            <p className="mt-4 text-center text-sm text-[#c9a86e]">{oracle.tip}</p>
            <button
              type="button"
              onClick={share}
              className="mt-6 w-full rounded-full bg-[#7c5cbf] py-3 text-sm text-white"
            >
              Share my oracle
            </button>
            <p className="mt-3 text-center text-[10px] uppercase tracking-widest text-white/30">
              GlowAI
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
