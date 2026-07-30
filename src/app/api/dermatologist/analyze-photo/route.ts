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

    const formData = await request.formData();
    const photo = formData.get('photo') as File;
    const sessionId = formData.get('session_id') as string;
    const metadata = JSON.parse(formData.get('metadata') as string);

    if (!photo) {
      return NextResponse.json(
        { error: "Photo is required" },
        { status: 400 }
      );
    }

    if (!sessionId) {
      return NextResponse.json(
        { error: "Session ID is required" },
        { status: 400 }
      );
    }

    // Upload photo to storage
    const filePath = `skin-photos/${user.id}/${sessionId}/${Date.now()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('skin-analysis')
      .upload(filePath, photo);

    if (uploadError) throw uploadError;

    const photoUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/skin-analysis/${filePath}`;

    // Analyze photo with AI
    const virtualDermatologist = VirtualDermatologist.getInstance();
    await virtualDermatologist.initialize();

    const analysis = await virtualDermatologist.analyzeSkinPhoto(
      user.id,
      sessionId,
      photoUrl,
      metadata
    );

    return NextResponse.json({
      success: true,
      analysis,
      photo_url: photoUrl
    });

  } catch (error) {
    console.error('Error analyzing photo:', error);
    return NextResponse.json(
      { error: "Failed to analyze photo" },
      { status: 500 }
    );
  }
}

