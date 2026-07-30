export const dynamic = "force-dynamic";
export const maxDuration = 180;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { findIndianDupes } from "@/lib/sera";
import { getUserSeraContext } from "@/lib/persona-context";

const bodySchema = z.object({
  productName: z.string().trim().min(1).max(200),
  budget_inr: z.number().int().min(50).max(50000).default(1500),
});

export async function POST(req: NextRequest) {
  try {
    const { user } = await getAuthContext();
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "productName and budget_inr required" }, { status: 400 });
    }

    const context = await getUserSeraContext(user?.id);
    const result = await findIndianDupes(
      parsed.data.productName,
      parsed.data.budget_inr,
      context
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("[/api/dupes]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Dupe search failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams.get("q") || "";
  // Lightweight autocomplete from local product names if table exists
  try {
    const { supabase } = await getAuthContext();
    const { data } = await supabase
      .from("products")
      .select("name, brand")
      .ilike("name", `%${q}%`)
      .limit(8);
    return NextResponse.json({ suggestions: data || [] });
  } catch {
    return NextResponse.json({
      suggestions: q
        ? [
            { name: q, brand: "Search" },
            { name: `${q} serum`, brand: "Popular" },
          ]
        : [],
    });
  }
}
