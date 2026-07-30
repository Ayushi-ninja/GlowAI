export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { generateDreamDescriptions } from "@/lib/sera";
import { generateSkinTextureImage } from "@/lib/huggingface";

const bodySchema = z.object({
  routineId: z.string().optional(),
  skinProfile: z.unknown().optional(),
});

const BUCKET = "glowai-uploads";

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    let skinProfile = parsed.data.skinProfile;
    if (!skinProfile) {
      const { data } = await supabase
        .from("skin_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      skinProfile = data;
    }

    const descriptions = await generateDreamDescriptions(
      skinProfile,
      parsed.data.routineId
    );
    const descList = [descriptions.day30, descriptions.day60, descriptions.day90];
    const labels = ["30 days", "60 days", "90 days"];

    const admin = getSupabaseAdmin();
    const imageUrls: string[] = [];
    const imagePaths: string[] = [];

    for (let i = 0; i < 3; i++) {
      const { buffer, contentType } = await generateSkinTextureImage(
        descList[i] || labels[i],
        labels[i]
      );
      const ext = contentType.includes("svg") ? "svg" : "png";
      const path = `dreams/${user.id}/${randomUUID()}-day${(i + 1) * 30}.${ext}`;
      const { error: upErr } = await admin.storage.from(BUCKET).upload(path, buffer, {
        contentType,
        upsert: true,
      });
      if (upErr) {
        console.error("[dreams] upload:", upErr);
        // still return data-url fallback
        const dataUrl = `data:${contentType};base64,${buffer.toString("base64")}`;
        imageUrls.push(dataUrl);
        imagePaths.push("");
      } else {
        const {
          data: { publicUrl },
        } = admin.storage.from(BUCKET).getPublicUrl(path);
        imageUrls.push(publicUrl);
        imagePaths.push(path);
      }
    }

    await supabase.from("sera_dreams").insert({
      user_id: user.id,
      routine_id: parsed.data.routineId || null,
      descriptions: descList,
      image_paths: imagePaths,
    });

    return NextResponse.json({
      images: imageUrls,
      descriptions: descList,
    });
  } catch (err) {
    console.error("[/api/dreams]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate skin dreams",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data } = await supabase
      .from("sera_dreams")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data) {
      return NextResponse.json({ images: [], descriptions: [] });
    }

    const admin = getSupabaseAdmin();
    const paths: string[] = Array.isArray(data.image_paths) ? data.image_paths : [];
    const images = paths.map((p) =>
      p ? admin.storage.from(BUCKET).getPublicUrl(p).data.publicUrl : ""
    );

    return NextResponse.json({
      images,
      descriptions: data.descriptions || [],
      created_at: data.created_at,
    });
  } catch (err) {
    console.error("[/api/dreams GET]", err);
    return NextResponse.json({ error: "Failed to load dreams" }, { status: 500 });
  }
}
