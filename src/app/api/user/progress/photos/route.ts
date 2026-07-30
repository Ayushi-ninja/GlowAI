export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthContext } from "@/lib/supabase/server";
import {
  uploadProgressPhoto,
  signProgressPhotoUrl,
  deleteProgressPhoto,
} from "@/lib/storage/progress-photos";

type SupabaseServerClient = ReturnType<typeof createSupabaseServerClient>;

// ── GET — list progress photos for the authenticated Pro user ────────────────

export async function GET(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { data: userProfile } = await supabase
      .from("profiles")
      .select("is_pro")
      .eq("id", user.id)
      .maybeSingle();

    if (!userProfile?.is_pro) {
      return NextResponse.json(
        { error: "Pro subscription required" },
        { status: 403 }
      );
    }

    const { data: photos, error } = await supabase
      .from("skin_photos")
      .select("*")
      .eq("user_id", user.id)
      .order("captured_at", { ascending: false });

    if (error) throw error;

    const signedPhotos = await Promise.all(
      (photos || []).map(async (photo) => {
        if (photo.photo_url) {
          const signedUrl = await signProgressPhotoUrl(supabase, photo.photo_url);
          return { ...photo, photo_url: signedUrl };
        }
        return photo;
      })
    );

    return NextResponse.json({ success: true, photos: signedPhotos });

  } catch (error) {
    console.error('Error fetching skin photos:', error);
    return NextResponse.json(
      { error: "Failed to fetch photos" },
      { status: 500 }
    );
  }
}

// ── POST — upload a progress photo to Supabase Storage ───────────────────────

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { data: userProfile } = await supabase
      .from("profiles")
      .select("is_pro")
      .eq("id", user.id)
      .maybeSingle();

    if (!userProfile?.is_pro) {
      return NextResponse.json(
        { error: "Pro subscription required" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('photo') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No photo provided" },
        { status: 400 }
      );
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { error: "File must be an image" },
        { status: 400 }
      );
    }

    const MAX_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File size must be less than 10MB" },
        { status: 400 }
      );
    }

    const storagePath = await uploadProgressPhoto(supabase, user.id, file);

    const { data: photo, error: insertError } = await supabase
      .from('skin_photos')
      .insert({
        user_id: user.id,
        photo_url: storagePath,
        captured_at: new Date().toISOString(),
        is_public: false,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    setTimeout(async () => {
      try {
        await analyzeSkinPhoto(photo.id, storagePath, supabase);
      } catch (err) {
        console.error('Error analyzing skin photo:', err);
      }
    }, 0);

    const returnedPhoto = {
      ...photo,
      photo_url: await signProgressPhotoUrl(supabase, photo.photo_url),
    };

    return NextResponse.json({ success: true, photo: returnedPhoto });

  } catch (error) {
    console.error('Error uploading skin photo:', error);
    return NextResponse.json(
      { error: "Failed to upload photo" },
      { status: 500 }
    );
  }
}

// ── DELETE — delete a progress photo from Storage and Supabase ─────────────────

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { data: userProfile } = await supabase
      .from("profiles")
      .select("is_pro")
      .eq("id", user.id)
      .maybeSingle();

    if (!userProfile?.is_pro) {
      return NextResponse.json(
        { error: "Pro subscription required" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const photoId = searchParams.get('id');

    if (!photoId) {
      return NextResponse.json(
        { error: "Photo ID is required" },
        { status: 400 }
      );
    }

    const { data: photo, error: fetchError } = await supabase
      .from('skin_photos')
      .select('*')
      .eq('id', photoId)
      .single();

    if (fetchError || !photo) {
      return NextResponse.json(
        { error: "Photo not found" },
        { status: 404 }
      );
    }

    if (photo.user_id !== user.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      );
    }

    if (photo.photo_url) {
      try {
        await deleteProgressPhoto(supabase, photo.photo_url);
      } catch (storageError) {
        console.error('Failed to delete object from Supabase Storage:', storageError);
      }
    }

    const { error: deleteError } = await supabase
      .from('skin_photos')
      .delete()
      .eq('id', photoId);

    if (deleteError) throw deleteError;

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Error deleting skin photo:', error);
    return NextResponse.json(
      { error: "Failed to delete photo" },
      { status: 500 }
    );
  }
}

/** Re-run vision/quality analysis on an existing photo (Glow Pro). */
export async function PATCH(request: NextRequest) {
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

    const body = await request.json().catch(() => ({}));
    const photoId =
      (body as { id?: string }).id || new URL(request.url).searchParams.get("id");

    if (!photoId) {
      return NextResponse.json({ error: "Photo ID is required" }, { status: 400 });
    }

    const { data: photo, error: fetchError } = await supabase
      .from("skin_photos")
      .select("*")
      .eq("id", photoId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError || !photo) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    await analyzeSkinPhoto(photo.id, photo.photo_url, supabase);

    const { data: updated } = await supabase
      .from("skin_photos")
      .select("*")
      .eq("id", photoId)
      .single();

    if (!updated) {
      return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      photo: {
        ...updated,
        photo_url: await signProgressPhotoUrl(supabase, updated.photo_url),
      },
    });
  } catch (error) {
    console.error("Error re-analyzing skin photo:", error);
    return NextResponse.json({ error: "Failed to re-analyze photo" }, { status: 500 });
  }
}

// ── Skin analysis ─────────────────────────────────────────────────────────────
// Prefers Ollama vision (SERA_VISION_MODEL); falls back to photo quality flags only.
// Clearly labelled — not a medical diagnosis.

async function analyzeSkinPhoto(
  photoId: string,
  storagePath: string,
  supabase: SupabaseServerClient
) {
  try {
    let brightness = 0.5;
    let contrast = 0.5;
    let imageBase64: string | null = null;

    try {
      const sharp = (await import("sharp")).default;
      const { data: signed } = await supabase.storage
        .from("progress-photos")
        .createSignedUrl(storagePath, 120);

      if (signed?.signedUrl) {
        const imgRes = await fetch(signed.signedUrl);
        const buf = Buffer.from(await imgRes.arrayBuffer());
        imageBase64 = buf.toString("base64");

        const { data, info } = await sharp(buf)
          .resize(64, 64, { fit: "inside" })
          .raw()
          .toBuffer({ resolveWithObject: true });

        const channels = info.channels || 3;
        const pixels = data.length / channels;
        let sum = 0;
        let sumSq = 0;
        for (let i = 0; i < data.length; i += channels) {
          const luma = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
          sum += luma;
          sumSq += luma * luma;
        }
        brightness = sum / pixels;
        const variance = Math.max(0, sumSq / pixels - brightness * brightness);
        contrast = Math.min(1, Math.sqrt(variance) * 3);
      }
    } catch (e) {
      console.warn("Image stats / base64 unavailable:", e);
    }

    let analysis: Record<string, unknown> | null = null;

    if (imageBase64) {
      try {
        const { analyzeSkinPhotoVision } = await import("@/lib/sera");
        const vision = await analyzeSkinPhotoVision(imageBase64);
        analysis = {
          is_simulated: false,
          source: "sera_vision_v1",
          skin_type: vision.skin_type,
          concerns: vision.concerns,
          hydration_score: vision.hydration_score,
          texture_score: vision.texture_score,
          evenness_score: vision.evenness_score,
          overall_score: vision.overall_score,
          severity_scores: vision.severity_scores,
          detected_conditions: vision.detected_conditions,
          recommendations: vision.recommendations,
          confidence: vision.confidence,
          image_stats: {
            brightness: Number(brightness.toFixed(3)),
            contrast: Number(contrast.toFixed(3)),
          },
          notes: [
            ...vision.notes,
            "Vision estimates only — not a dermatologist diagnosis.",
          ],
          disclaimer:
            "Not medical advice. GlowAI photo analysis is educational and may be inaccurate.",
          analyzed_image_url: storagePath,
          analysis_timestamp: new Date().toISOString(),
        };
      } catch (visionError) {
        console.warn("Sera vision unavailable, using quality check only:", visionError);
      }
    }

    if (!analysis) {
      // Quality-only fallback — do not invent skin scores without vision.
      const concerns: string[] = [];
      if (brightness < 0.35) concerns.push("underexposed_photo");
      if (brightness > 0.85) concerns.push("overexposed_photo");
      if (contrast < 0.12) concerns.push("low_detail");

      analysis = {
        is_simulated: true,
        source: "quality_check_v1",
        skin_type: "undetermined",
        concerns,
        hydration_score: null,
        texture_score: null,
        evenness_score: null,
        overall_score: null,
        image_stats: {
          brightness: Number(brightness.toFixed(3)),
          contrast: Number(contrast.toFixed(3)),
        },
        notes: [
          "Photo uploaded successfully.",
          "Skin scoring needs Sera vision (set SERA_VISION_MODEL, e.g. llava, with Ollama).",
          concerns.length
            ? `Photo quality flags: ${concerns.join(", ")}.`
            : "Photo quality looks usable; re-analyze once vision is available.",
        ],
        disclaimer:
          "Not medical advice. No skin scores were generated — vision model was unavailable.",
        analyzed_image_url: storagePath,
        analysis_timestamp: new Date().toISOString(),
      };
    }

    await supabase
      .from("skin_photos")
      .update({
        analysis_result: analysis,
        updated_at: new Date().toISOString(),
      })
      .eq("id", photoId);

    console.info("Skin photo analysis recorded for:", photoId, analysis.source);
  } catch (error) {
    console.error("Error in skin photo analysis:", error);
  }
}
