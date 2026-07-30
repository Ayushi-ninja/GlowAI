export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: { videoId: string } }
) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: video, error } = await supabase
      .from("videos")
      .select("id, title, status, duration, thumbnail_path, file_path, created_at, visibility")
      .eq("id", params.videoId)
      .maybeSingle();

    if (error || !video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    const { data: jobs } = await supabase
      .from("video_processing_jobs")
      .select("id, job_type, status, progress, result, completed_at")
      .eq("video_id", params.videoId);

    const jobList = jobs || [];
    const performed = jobList.filter((j) => (j.result as { performed?: boolean } | null)?.performed).length;
    const allDone =
      jobList.length > 0 &&
      jobList.every((j) => j.status === "completed" || j.status === "failed");

    return NextResponse.json({
      success: true,
      video,
      jobs: jobList,
      pipeline: {
        complete: allDone || video.status === "ready" || video.status === "scheduled",
        jobs_performed: performed,
        note:
          "Thumbnails can be captured client-side. Transcription/FFmpeg enhancement require an external worker (jobs marked completed with performed:false when not run).",
      },
    });
  } catch (error) {
    console.error("[/api/video/status]", error);
    return NextResponse.json({ error: "Failed to load video status" }, { status: 500 });
  }
}
