import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { randomUUID } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const UPLOADS_BUCKET = "glowai-uploads";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 });
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ success: false, error: "File must be an image" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: "File exceeds 5MB limit" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const processedImage = await sharp(buffer)
      .resize(800, 800, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();

    const thumbnailImage = await sharp(buffer)
      .resize(200, 200, { fit: "cover" })
      .jpeg({ quality: 80 })
      .toBuffer();

    const fileId = randomUUID();
    const key = `progress/${fileId}.jpg`;
    const thumbKey = `progress/${fileId}_thumb.jpg`;

    const supabase = getSupabaseAdmin();
    const bucket = supabase.storage.from(UPLOADS_BUCKET);

    const [mainResult, thumbResult] = await Promise.all([
      bucket.upload(key, processedImage, {
        contentType: "image/jpeg",
        upsert: false,
      }),
      bucket.upload(thumbKey, thumbnailImage, {
        contentType: "image/jpeg",
        upsert: false,
      }),
    ]);

    if (mainResult.error) throw mainResult.error;
    if (thumbResult.error) throw thumbResult.error;

    const baseUrl = getEnv().NEXT_PUBLIC_SUPABASE_URL;
    const url = `${baseUrl}/storage/v1/object/public/${UPLOADS_BUCKET}/${key}`;
    const thumbnailUrl = `${baseUrl}/storage/v1/object/public/${UPLOADS_BUCKET}/${thumbKey}`;

    return NextResponse.json({ success: true, url, thumbnailUrl });
  } catch (error) {
    console.error("[/api/upload]", error);
    return NextResponse.json({ success: false, error: "Upload failed" }, { status: 500 });
  }
}
