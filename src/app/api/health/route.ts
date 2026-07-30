import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSeraOnline } from "@/lib/sera";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createClient();
    const { error } = await supabase.from('profiles').select('id', { count: 'exact', head: true });
    const dbOk = !error;
    
    const seraOnline = await isSeraOnline();

    return NextResponse.json({
      status: seraOnline && dbOk ? "ok" : "degraded",
      sera: seraOnline ? "online" : "offline",
      supabase: dbOk ? "connected" : "error",
      model: process.env.SERA_MODEL_NAME || "sera",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({
      status: "degraded",
      sera: "error",
      supabase: "error",
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}
