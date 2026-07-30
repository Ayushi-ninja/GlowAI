export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

const FALLBACK_PACKAGES = [
  {
    id: "starter",
    name: "Starter Package",
    price: 25000,
    duration: "30 days",
    features: [
      "5 verified influencers",
      "100K total impressions",
      "Content creation guidance",
      "Performance tracking",
      "Basic analytics dashboard",
    ],
    impressions: 100000,
    influencer_slots: 5,
    description: "Perfect for brands new to influencer marketing",
  },
  {
    id: "growth",
    name: "Growth Package",
    price: 75000,
    duration: "60 days",
    features: [
      "15 verified influencers",
      "500K total impressions",
      "Content strategy consultation",
      "Advanced analytics",
      "A/B testing support",
      "Priority support",
    ],
    impressions: 500000,
    influencer_slots: 15,
    description: "Ideal for growing brands looking to scale",
  },
  {
    id: "premium",
    name: "Premium Package",
    price: 200000,
    duration: "90 days",
    features: [
      "50 verified influencers",
      "2M total impressions",
      "Full-service campaign management",
      "Custom content creation",
      "Video production support",
      "Dedicated account manager",
      "Advanced ROI tracking",
      "Brand safety guarantees",
    ],
    impressions: 2000000,
    influencer_slots: 50,
    description: "Comprehensive solution for established brands",
  },
  {
    id: "enterprise",
    name: "Enterprise Package",
    price: 500000,
    duration: "180 days",
    features: [
      "Unlimited influencer partnerships",
      "5M+ total impressions",
      "White-label campaign portal",
      "Custom integrations",
      "Exclusive influencer access",
      "Full creative team support",
      "Multi-platform campaigns",
      "Advanced attribution modeling",
      "Quarterly strategy reviews",
    ],
    impressions: 5000000,
    influencer_slots: 100,
    description: "Tailored solutions for enterprise brands",
  },
];

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("sponsor_packages")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data?.length) {
      return NextResponse.json({
        success: true,
        packages: FALLBACK_PACKAGES,
        source: error ? "fallback" : "fallback_empty",
      });
    }

    const packages = data.map((row) => ({
      id: row.id,
      name: row.name,
      price: row.price,
      duration: row.duration,
      features: row.features || [],
      impressions: row.impressions,
      influencer_slots: row.influencer_slots,
      description: row.description,
    }));

    return NextResponse.json({ success: true, packages, source: "database" });
  } catch (error) {
    console.error("Error fetching sponsorship packages:", error);
    return NextResponse.json({ error: "Failed to fetch packages" }, { status: 500 });
  }
}
