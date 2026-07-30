"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const FEELINGS = [
  "oily",
  "dry",
  "balanced",
  "sensitive",
  "breaking_out",
] as const;

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  bonusQuestion?: string | null;
};

export function DailyCheckIn({ open, onClose, onSaved, bonusQuestion }: Props) {
  const [step, setStep] = useState(1);
  const [rating, setRating] = useState(3);
  const [feeling, setFeeling] = useState<string>("balanced");
  const [sleep, setSleep] = useState(7);
  const [stress, setStress] = useState(2);
  const [bonusAnswer, setBonusAnswer] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setStep(1);
  }, [open]);

  if (!open) return null;

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skin_rating: rating,
          skin_feeling: feeling,
          sleep_hours: sleep,
          stress_level: stress,
          diet_notes: bonusAnswer || undefined,
          notes: bonusQuestion ? `${bonusQuestion}: ${bonusAnswer}` : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      onSaved?.();
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 p-4 backdrop-blur-sm sm:items-center"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-rose-light bg-surface p-6"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-xs uppercase tracking-[0.16em] text-gold">
          Daily check-in · under 60s
        </p>
        <h2 className="mt-1 font-display text-2xl text-charcoal">
          {step === 1 && "How is your skin today?"}
          {step === 2 && "How does it feel?"}
          {step === 3 && "Sleep last night"}
          {step === 4 && (bonusQuestion || "Anything else?")}
        </h2>

        {step === 1 && (
          <div className="mt-6 flex justify-between gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`flex h-14 w-14 flex-col items-center justify-center rounded-2xl text-lg ${
                  rating === n ? "bg-rose text-inverse" : "bg-cream text-charcoal"
                }`}
              >
                {["😫", "😕", "😐", "🙂", "✨"][n - 1]}
                <span className="text-[10px]">{n}</span>
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {FEELINGS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFeeling(f)}
                className={`rounded-full px-3 py-1.5 text-sm ${
                  feeling === f ? "bg-rose text-inverse" : "bg-cream text-charcoal"
                }`}
              >
                {f.replace("_", " ")}
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="mt-6">
            <input
              type="range"
              min={3}
              max={12}
              step={0.5}
              value={sleep}
              onChange={(e) => setSleep(Number(e.target.value))}
              className="w-full"
            />
            <p className="mt-2 text-center text-sm text-charcoal">{sleep} hours</p>
            <p className="mt-4 text-xs text-muted">Stress level</p>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStress(n)}
                  className={`h-9 w-9 rounded-full text-sm ${
                    stress === n ? "bg-gold text-inverse" : "bg-cream"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <textarea
            className="mt-6 w-full rounded-2xl border border-rose-light px-4 py-3 text-sm"
            rows={3}
            placeholder={bonusQuestion || "Optional note"}
            value={bonusAnswer}
            onChange={(e) => setBonusAnswer(e.target.value)}
          />
        )}

        <div className="mt-6 flex gap-2">
          {step > 1 && (
            <Button variant="outline" className="flex-1" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          )}
          {step < 4 ? (
            <Button className="flex-1" onClick={() => setStep((s) => s + 1)}>
              Next
            </Button>
          ) : (
            <Button className="flex-1" disabled={saving} onClick={() => void save()}>
              {saving ? "Saving…" : "Done"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
