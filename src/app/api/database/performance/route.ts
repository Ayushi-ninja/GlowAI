export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import DatabaseOptimization from "@/lib/database/optimization";

export async function GET(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query');

    const optimization = DatabaseOptimization.getInstance();
    await optimization.initialize();

    if (query) {
      const analysis = await optimization.analyzeQueryPerformance(query);
      return NextResponse.json({
        success: true,
        analysis
      });
    }

    const performance = await optimization.monitorPerformance();

    return NextResponse.json({
      success: true,
      performance
    });

  } catch (error) {
    console.error('Error monitoring database performance:', error);
    return NextResponse.json(
      { error: "Failed to monitor database performance" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { query } = body;

    if (!query) {
      return NextResponse.json(
        { error: "Query is required" },
        { status: 400 }
      );
    }

    const optimization = DatabaseOptimization.getInstance();
    await optimization.initialize();

    const analysis = await optimization.analyzeQueryPerformance(query);

    return NextResponse.json({
      success: true,
      analysis
    });

  } catch (error) {
    console.error('Error analyzing query performance:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to analyze query performance" },
      { status: 500 }
    );
  }
}

