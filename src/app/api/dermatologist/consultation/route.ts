export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import VirtualDermatologist from "@/lib/ai/virtual-dermatologist";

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
    const { 
      consultation_type, 
      symptoms, 
      medical_history, 
      lifestyle_factors,
      notes 
    } = body;

    if (!consultation_type) {
      return NextResponse.json(
        { error: "Consultation type is required" },
        { status: 400 }
      );
    }

    const virtualDermatologist = VirtualDermatologist.getInstance();
    await virtualDermatologist.initialize();

    // Start consultation session
    const session = await virtualDermatologist.startConsultation(user.id, consultation_type, {
      symptoms,
      medical_history,
      lifestyle_factors,
      notes
    });

    // If AI-only consultation, generate comprehensive analysis
    if (consultation_type === 'ai_only') {
      const analysis = await virtualDermatologist.generateComprehensiveConsultation(
        user.id,
        session.id,
        {
          symptoms,
          medical_history,
          lifestyle_factors,
          notes
        }
      );

      return NextResponse.json({
        success: true,
        session,
        analysis
      });
    }

    return NextResponse.json({
      success: true,
      session
    });

  } catch (error) {
    console.error('Error starting consultation:', error);
    return NextResponse.json(
      { error: "Failed to start consultation" },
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

    const virtualDermatologist = VirtualDermatologist.getInstance();
    await virtualDermatologist.initialize();

    const history = await virtualDermatologist.getConsultationHistory(user.id);

    return NextResponse.json({
      success: true,
      consultations: history
    });

  } catch (error) {
    console.error('Error fetching consultation history:', error);
    return NextResponse.json(
      { error: "Failed to fetch consultation history" },
      { status: 500 }
    );
  }
}

