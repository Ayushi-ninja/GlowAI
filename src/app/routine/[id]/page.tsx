"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { RoutineDisplay } from "@/components/routine/routine-display";
import { Routine, RoutineStep } from "@/lib/ai/recommendation-engine";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Share2, Download } from "lucide-react";

interface SavedRoutine {
  id: string;
  skin_summary: string;
  am_steps: RoutineStep[];
  pm_steps: RoutineStep[];
  weekly_treatments: Routine["weekly_treatments"];
  ingredient_warnings: Routine["ingredient_warnings"];
  pro_tips: string[];
  generated_at: string;
}

export default function RoutineDetailPage() {
  const params = useParams();
  const router = useRouter();
  const routineId = params.id as string;
  
  const [routine, setRoutine] = useState<SavedRoutine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!routineId) {
      router.push('/dashboard');
      return;
    }

    fetchRoutine();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineId, router]);

  const fetchRoutine = async () => {
    try {
      const response = await fetch(`/api/routine/${routineId}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Routine not found');
        } else if (response.status === 401) {
          router.push('/');
          return;
        }
        throw new Error('Failed to fetch routine');
      }

      const data = await response.json();
      const raw = data.routine || {};
      const proTips = (raw.pro_tips || [])
        .map((tip: unknown) => {
          if (typeof tip === "string") return tip;
          if (tip && typeof tip === "object") {
            const obj = tip as { tip?: string; text?: string; reason?: string };
            const main = obj.tip || obj.text || "";
            return main && obj.reason && obj.reason !== main
              ? `${main} — ${obj.reason}`
              : main || obj.reason || "";
          }
          return "";
        })
        .filter(Boolean);
      // Normalize both schema variants (am_steps vs am_routine)
      setRoutine({
        ...raw,
        am_steps: raw.am_steps || raw.am_routine || [],
        pm_steps: raw.pm_steps || raw.pm_routine || [],
        weekly_treatments: raw.weekly_treatments || [],
        ingredient_warnings: raw.ingredient_warnings || [],
        pro_tips: proTips,
        generated_at: raw.generated_at || raw.created_at,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    const text =
      "Check out my personalized skincare routine from GlowAI!\n" + url;

    try {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({
            title: "My Personalized Skincare Routine - GlowAI",
            text,
            url,
          });
          toast.success("Routine shared");
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return;
        }
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        toast.success("Routine link copied to clipboard");
      } else {
        toast.error("Couldn’t copy link");
      }
    } catch {
      toast.error("Share failed");
    }
  };

  const handleExport = () => {
    if (!routine) return;

    const exportData = {
      routine: {
        skin_summary: routine.skin_summary,
        am_steps: routine.am_steps,
        pm_steps: routine.pm_steps,
        weekly_treatments: routine.weekly_treatments,
        ingredient_warnings: routine.ingredient_warnings,
        pro_tips: routine.pro_tips,
      },
      generated_at: routine.generated_at,
      exported_at: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glowai-routine-${routine.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading your routine…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="bg-rose-light border border-rose/40 rounded-card p-8 max-w-md mx-6">
          <h2 className="font-display text-2xl text-charcoal mb-4">
            Routine Not Found
          </h2>
          <p className="text-muted mb-6">{error}</p>
          <div className="space-y-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center w-full rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
            >
              Back to Dashboard
            </Link>
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center justify-center w-full rounded-full border border-rose px-6 py-3 text-sm text-rose hover:bg-rose-light transition-colors"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!routine) {
    return null;
  }

  const routineForDisplay: Routine = {
    skin_summary: routine.skin_summary,
    am_steps: routine.am_steps || [],
    pm_steps: routine.pm_steps || [],
    weekly_treatments: routine.weekly_treatments || [],
    ingredient_warnings: routine.ingredient_warnings || [],
    pro_tips: routine.pro_tips || [],
  };

  return (
    <div className="min-h-screen bg-cream">
      {/* Header */}
      <div className="bg-white border-b border-rose-light">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center space-x-2 rounded-full px-3 py-2 text-sm text-muted hover:text-charcoal hover:bg-rose-light transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </Link>
            
            <div className="flex items-center space-x-3">
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleShare}
                className="flex items-center space-x-2"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </Button>
              
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleExport}
                className="flex items-center space-x-2"
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Routine Content */}
      <div className="py-8">
        <div className="mb-8 text-center">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose">
            Saved routine
          </p>
          <h1 className="font-display text-4xl text-charcoal mt-2">
            Your Skincare Routine
          </h1>
          <p className="text-muted mt-4">
            Created on {new Date(routine.generated_at).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
        </div>

        <RoutineDisplay 
          routine={routineForDisplay} 
          isAuthenticated={true}
        />
      </div>
    </div>
  );
}
