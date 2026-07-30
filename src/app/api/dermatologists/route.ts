export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

const FALLBACK = [
  {
    id: "a1000000-0000-4000-8000-000000000001",
    name: "Anjali Sharma",
    credentials: "MD, Dermatologist",
    specialization: ["Acne", "Anti-Aging", "Pigmentation"],
    experience_years: 12,
    rating: 4.8,
    consultation_fee: 1500,
    bio: "Dr. Sharma specializes in cosmetic dermatology with over 12 years of experience treating Indian skin types.",
    languages: ["English", "Hindi", "Gujarati"],
    available_today: true,
    response_time: "2-4 hours",
  },
  {
    id: "a1000000-0000-4000-8000-000000000002",
    name: "Rahul Patel",
    credentials: "MBBS, DVD",
    specialization: ["Sensitive Skin", "Eczema", "Psoriasis"],
    experience_years: 8,
    rating: 4.9,
    consultation_fee: 1200,
    bio: "Dr. Patel is an expert in treating sensitive skin conditions and allergic reactions common in the Indian climate.",
    languages: ["English", "Hindi", "Marathi"],
    available_today: false,
    response_time: "4-6 hours",
  },
  {
    id: "a1000000-0000-4000-8000-000000000003",
    name: "Priya Nair",
    credentials: "MD, FAAD",
    specialization: ["Hair Disorders", "Nail Disorders", "General Dermatology"],
    experience_years: 15,
    rating: 4.7,
    consultation_fee: 1800,
    bio: "Dr. Nair has extensive experience in treating hair and nail disorders specific to Indian patients.",
    languages: ["English", "Hindi", "Malayalam", "Tamil"],
    available_today: true,
    response_time: "1-2 hours",
  },
  {
    id: "a1000000-0000-4000-8000-000000000004",
    name: "Vikram Mehta",
    credentials: "MD, FRCP",
    specialization: ["Skin Cancer", "Dermatosurgery", "Cosmetic Procedures"],
    experience_years: 20,
    rating: 4.9,
    consultation_fee: 2000,
    bio: "Dr. Mehta is a renowned dermatosurgeon with expertise in both medical and cosmetic procedures.",
    languages: ["English", "Hindi", "Gujarati", "Punjabi"],
    available_today: false,
    response_time: "6-8 hours",
  },
];

function mapRow(row: Record<string, unknown>) {
  const availability = (row.availability as { available_today?: boolean; response_time?: string }) || {};
  return {
    id: String(row.id),
    name: String(row.name || ""),
    credentials: String(row.credentials || ""),
    specialization: Array.isArray(row.specializations)
      ? row.specializations.map(String)
      : Array.isArray(row.specialization)
        ? (row.specialization as unknown[]).map(String)
        : [],
    experience_years: Number(row.experience_years) || 0,
    rating: Number(row.rating) || 5,
    consultation_fee: Number(row.consultation_fee) || 0,
    bio: String(row.bio || ""),
    languages: Array.isArray(row.languages) ? row.languages.map(String) : [],
    available_today: availability.available_today ?? true,
    response_time: availability.response_time || "2-6 hours",
  };
}

export async function GET(_request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: userProfile } = await supabase
      .from("profiles")
      .select("is_pro")
      .eq("id", user.id)
      .maybeSingle();

    if (!userProfile?.is_pro) {
      return NextResponse.json({ error: "Pro subscription required" }, { status: 403 });
    }

    const { data, error } = await supabase
      .from("dermatologists")
      .select("*")
      .eq("verified", true)
      .order("rating", { ascending: false });

    if (error) {
      console.warn("[dermatologists] DB query failed, using fallback:", error.message);
      return NextResponse.json({ success: true, dermatologists: FALLBACK, source: "fallback" });
    }

    const dermatologists = (data || []).map((row) => mapRow(row as Record<string, unknown>));

    return NextResponse.json({
      success: true,
      dermatologists: dermatologists.length ? dermatologists : FALLBACK,
      source: dermatologists.length ? "database" : "fallback",
    });
  } catch (error) {
    console.error("Error fetching dermatologists:", error);
    return NextResponse.json({ error: "Failed to fetch dermatologists" }, { status: 500 });
  }
}
