export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

    const { data: routines, error } = await supabase
      .from('routines')
      .select('*')
      .eq('user_id', user.id)
      .order('generated_at', { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ 
      success: true,
      routines: routines || []
    });

  } catch (error) {
    console.error('Error fetching user routines:', error);
    return NextResponse.json(
      { error: "Failed to fetch routines" },
      { status: 500 }
    );
  }
}

