export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import DatabaseOptimization from "@/lib/database/optimization";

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
    const { table_name, optimization_type, description, implementation } = body;

    if (!table_name || !optimization_type || !implementation) {
      return NextResponse.json(
        { error: "Table name, optimization type, and implementation are required" },
        { status: 400 }
      );
    }

    const optimization = DatabaseOptimization.getInstance();
    await optimization.initialize();

    const result = await optimization.createOptimization(
      table_name,
      optimization_type,
      description,
      implementation
    );

    return NextResponse.json({
      success: true,
      optimization: result
    });

  } catch (error) {
    console.error('Error creating optimization:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create optimization" },
      { status: 500 }
    );
  }
}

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
    const table_name = searchParams.get('table_name');

    const optimization = DatabaseOptimization.getInstance();
    await optimization.initialize();

    if (table_name) {
      const result = await optimization.optimizeTable(table_name);
      return NextResponse.json({
        success: true,
        result
      });
    }

    const report = await optimization.getOptimizationReport();

    return NextResponse.json({
      success: true,
      report
    });

  } catch (error) {
    console.error('Error fetching optimization data:', error);
    return NextResponse.json(
      { error: "Failed to fetch optimization data" },
      { status: 500 }
    );
  }
}

