export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Processes video_processing_jobs that were marked completed with performed:false.
 * - content_analysis: lightweight tag summary from title/description (no FFmpeg)
 * - transcription / quality_enhancement: leave honest "needs worker" notes
 * Protect with CRON_SECRET.
 */
export async function POST(req: NextRequest) {
  try {
    const expected = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization");
    const urlSecret = new URL(req.url).searchParams.get("secret");
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : urlSecret;
    if (expected && token !== expected) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = getSupabaseAdmin();
    const { data: jobs, error } = await admin
      .from("video_processing_jobs")
      .select("*, videos(id, title, description, tags, thumbnail_path, file_path)")
      .eq("status", "completed")
      .limit(40);

    if (error) {
      return NextResponse.json(
        { error: "Could not load jobs", details: error.message },
        { status: 500 }
      );
    }

    let updated = 0;
    const now = new Date().toISOString();

    for (const job of jobs || []) {
      const result = (job.result || {}) as Record<string, unknown>;
      if (result.performed === true || result.worker_processed === true) continue;

      const video = job.videos as {
        id?: string;
        title?: string;
        description?: string;
        tags?: string[];
        thumbnail_path?: string | null;
      } | null;

      if (job.job_type === "thumbnail_extraction") {
        const hasThumb = !!video?.thumbnail_path;
        await admin
          .from("video_processing_jobs")
          .update({
            result: {
              ...result,
              performed: hasThumb,
              worker_processed: true,
              note: hasThumb
                ? "Thumbnail present (client upload)."
                : "No thumbnail — capture client-side or wire FFmpeg worker.",
              checked_at: now,
            },
            completed_at: now,
          })
          .eq("id", job.id);
        updated += 1;
        continue;
      }

      if (job.job_type === "content_analysis" && video) {
        const tags = Array.isArray(video.tags) ? video.tags : [];
        const summary = [
          video.title ? `Title: ${video.title}` : null,
          video.description ? `Description length: ${video.description.length}` : null,
          tags.length ? `Tags: ${tags.join(", ")}` : "No tags",
        ]
          .filter(Boolean)
          .join(" · ");

        await admin
          .from("video_processing_jobs")
          .update({
            result: {
              ...result,
              performed: true,
              worker_processed: true,
              analysis: {
                summary,
                tag_count: tags.length,
                has_description: !!video.description,
                source: "metadata_v1",
              },
              note: "Metadata content analysis (not ML/video frame analysis).",
              checked_at: now,
            },
            completed_at: now,
          })
          .eq("id", job.id);
        updated += 1;
        continue;
      }

      if (job.job_type === "transcription" || job.job_type === "quality_enhancement") {
        await admin
          .from("video_processing_jobs")
          .update({
            result: {
              ...result,
              performed: false,
              worker_processed: true,
              note:
                job.job_type === "transcription"
                  ? "Still requires Whisper/speech worker — not run."
                  : "Still requires FFmpeg enhancement worker — not run.",
              checked_at: now,
            },
            completed_at: now,
          })
          .eq("id", job.id);
        updated += 1;
      }
    }

    return NextResponse.json({
      success: true,
      scanned: (jobs || []).length,
      updated,
      at: now,
    });
  } catch (error) {
    console.error("[/api/cron/video-jobs]", error);
    return NextResponse.json({ error: "Video job cron failed" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
