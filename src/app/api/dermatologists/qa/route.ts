export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const status = searchParams.get("status");

    let query = supabase
      .from("dermatologist_qa")
      .select(
        `
        *,
        profiles(full_name),
        dermatologist:dermatologists(name, credentials)
      `
      )
      .order("created_at", { ascending: false });

    if (category && category !== "all") {
      query = query.eq("category", category);
    }

    if (status) {
      query = query.eq("status", status);
    }

    const { data: threads, error } = await query;

    if (error) {
      // Table/join may be missing — return empty rather than 500 for mobile UX
      console.warn("[qa GET]", error.message);
      return NextResponse.json({ success: true, threads: [], message: error.message });
    }

    const { data: userUpvotes } = await supabase
      .from("qa_upvotes")
      .select("thread_id")
      .eq("user_id", user.id);

    const userUpvotedThreadIds = new Set(
      userUpvotes?.map((upvote) => upvote.thread_id) || []
    );

    const formattedThreads =
      threads?.map((thread) => {
        const answerText =
          typeof thread.answer === "string"
            ? thread.answer
            : (thread.answer as { content?: string } | null)?.content;

        const derm = thread.dermatologist as
          | { name?: string; credentials?: string }
          | null
          | undefined;

        return {
          ...thread,
          user_upvoted: userUpvotedThreadIds.has(thread.id),
          upvotes: thread.upvotes || 0,
          answer: answerText
            ? {
                content: answerText,
                created_at: thread.answered_at || thread.updated_at || thread.created_at,
              }
            : undefined,
          dermatologist: derm?.name
            ? { name: derm.name, credentials: derm.credentials || "" }
            : answerText
              ? { name: "GlowAI Expert", credentials: "Verified answer" }
              : undefined,
        };
      }) || [];

    return NextResponse.json({
      success: true,
      threads: formattedThreads,
    });
  } catch (error) {
    console.error("Error fetching Q&A threads:", error);
    return NextResponse.json({ error: "Failed to fetch Q&A threads" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { title, content, category } = body;

    if (!title || !content || !category) {
      return NextResponse.json(
        { error: "Title, content, and category are required" },
        { status: 400 }
      );
    }

    const { data: thread, error } = await supabase
      .from("dermatologist_qa")
      .insert({
        user_id: user.id,
        title: String(title).trim(),
        content: String(content).trim(),
        category,
        status: "open",
        upvotes: 0,
      })
      .select()
      .single();

    if (error) {
      console.error("[qa POST]", error);
      return NextResponse.json(
        { error: "Could not create question. Check dermatologist_qa table / RLS." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      thread,
    });
  } catch (error) {
    console.error("Error creating Q&A thread:", error);
    return NextResponse.json({ error: "Failed to create question" }, { status: 500 });
  }
}
