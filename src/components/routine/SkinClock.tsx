"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

export type ClockSlot = {
  time: string;
  period?: string;
  product?: string;
  reason?: string;
  step?: string;
};

export type BioEvent = {
  time: string;
  event: string;
  description?: string;
};

function parseHour(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) + (m || 0) / 60;
}

function polar(cx: number, cy: number, r: number, hour: number) {
  const angle = ((hour % 24) / 24) * Math.PI * 2 - Math.PI / 2;
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

export function SkinClock({
  schedule,
  biologicalEvents,
}: {
  schedule: ClockSlot[];
  biologicalEvents: BioEvent[];
}) {
  const [selected, setSelected] = useState<ClockSlot | BioEvent | null>(null);
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;

  const slots = useMemo(() => schedule || [], [schedule]);
  const bios = useMemo(() => biologicalEvents || [], [biologicalEvents]);

  const setReminders = async () => {
    if (!("Notification" in window)) {
      toast.error("Notifications not supported");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      toast.error("Enable notifications to set reminders");
      return;
    }
    for (const s of slots) {
      if (!s.time) continue;
      // Schedule relative demo reminder (~few seconds offset by hour index)
      const hour = parseHour(s.time);
      const delayMs = Math.max(2000, (hour % 12) * 1000);
      window.setTimeout(() => {
        new Notification("GlowAI Skin Clock", {
          body: `${s.time} — ${s.product || s.step || "Routine step"}\n${s.reason || ""}`,
        });
      }, delayMs);
    }
    toast.success("Reminders scheduled for today’s session");
  };

  return (
    <div className="rounded-card border border-rose-light bg-white p-5">
      <h3 className="font-display text-xl text-charcoal">Your Skin Clock</h3>
      <p className="mt-1 text-sm text-muted">
        Outer ring: biology · Inner ring: products (AM warm / PM cool)
      </p>

      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto mt-4 max-w-sm">
        <circle cx={cx} cy={cy} r={140} fill="none" stroke="rgb(242,221,217)" strokeWidth={18} />
        <circle cx={cx} cy={cy} r={100} fill="none" stroke="rgb(214,234,217)" strokeWidth={14} />
        {Array.from({ length: 24 }).map((_, h) => {
          const p1 = polar(cx, cy, 148, h);
          const p2 = polar(cx, cy, 156, h);
          return (
            <line
              key={h}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="rgb(140,128,120)"
              strokeWidth={h % 6 === 0 ? 2 : 1}
            />
          );
        })}
        {bios.map((b, i) => {
          const p = polar(cx, cy, 140, parseHour(b.time));
          return (
            <circle
              key={`b-${i}`}
              cx={p.x}
              cy={p.y}
              r={8}
              fill="rgb(140,128,120)"
              className="cursor-pointer"
              onClick={() => setSelected(b)}
            >
              <title>{b.event}</title>
            </circle>
          );
        })}
        {slots.map((s, i) => {
          const p = polar(cx, cy, 100, parseHour(s.time));
          const warm = (s.period || "").toUpperCase() === "AM";
          return (
            <circle
              key={`s-${i}`}
              cx={p.x}
              cy={p.y}
              r={9}
              fill={warm ? "rgb(201,132,122)" : "rgb(122,158,135)"}
              className="cursor-pointer"
              onClick={() => setSelected(s)}
            >
              <title>{s.product || s.step}</title>
            </circle>
          );
        })}
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="rgb(44,36,32)"
          fontSize="14"
          fontFamily="var(--font-playfair), Georgia, serif"
        >
          24h
        </text>
      </svg>

      {selected && (
        <div className="mt-4 rounded-lg bg-cream p-4 text-sm">
          <p className="font-medium text-charcoal">
            {"time" in selected ? selected.time : ""}{" "}
            {"product" in selected
              ? selected.product || selected.step
              : "event" in selected
                ? selected.event
                : ""}
          </p>
          <p className="mt-1 text-muted">
            {"reason" in selected
              ? selected.reason
              : "description" in selected
                ? selected.description
                : ""}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={setReminders}
        className="mt-4 rounded-full bg-rose px-5 py-2 text-sm text-inverse hover:bg-rose-dark"
      >
        Set reminders
      </button>
    </div>
  );
}
