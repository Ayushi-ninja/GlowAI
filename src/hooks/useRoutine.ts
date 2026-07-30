"use client";

import { useState, useEffect } from "react";
import { createBrowserClient } from "@/lib/supabase";

const STORAGE_KEY = "glowai_routine";

function readSessionRoutine() {
  if (typeof window === "undefined") return null;
  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

export function useRoutine() {
  const [routine, setRoutine] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const supabase = createBrowserClient();

  useEffect(() => {
    const fetchRoutine = async () => {
      const sessionRoutine = readSessionRoutine();
      if (sessionRoutine) {
        setRoutine(sessionRoutine);
        setIsLoaded(true);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("routines")
          .select("*")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();
        if (data) setRoutine(data);
      }
      setIsLoaded(true);
    };
    fetchRoutine();
  }, [supabase]);

  const fetchRoutine = async () => {
    setIsLoaded(false);
    const sessionRoutine = readSessionRoutine();
    if (sessionRoutine) {
      setRoutine(sessionRoutine);
      setIsLoaded(true);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from("routines")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      if (data) setRoutine(data);
    }
    setIsLoaded(true);
  };

  const saveRoutine = async (data: any) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("routines").update({ is_active: false }).eq("user_id", user.id);
      await supabase.from("routines").insert({
        user_id: user.id,
        am_routine: data.am_steps || data.am_routine || [],
        pm_routine: data.pm_steps || data.pm_routine || [],
        weekly_treatments: data.weekly_treatments || [],
        ingredient_warnings: data.ingredient_warnings || [],
        pro_tips: data.pro_tips || [],
        skin_summary: data.skin_summary,
        is_active: true,
      });
    }
    setRoutine(data);
  };

  return { routine, isLoaded, fetchRoutine, saveRoutine };
}
