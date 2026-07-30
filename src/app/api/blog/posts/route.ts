export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { ensureBlogSeeded, listBlogPosts } from "@/lib/blog/queries";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const tag = searchParams.get("tag");
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);
    const adminView = searchParams.get("admin") === "1";

    if (adminView) {
      const { supabase, user } = await getAuthContext();
      if (!user) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("is_pro")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile?.is_pro) {
        return NextResponse.json(
          { error: "Glow Pro required" },
          { status: 403 }
        );
      }

      const admin = getSupabaseAdmin();
      let query = admin
        .from("blog_posts")
        .select("*", { count: "exact" })
        .order("updated_at", { ascending: false });

      if (category && category !== "all") {
        query = query.eq("category", category);
      }

      const { data, error, count } = await query.range(offset, offset + limit - 1);

      if (error) {
        return NextResponse.json(
          {
            error:
              "Could not list posts. Apply migration 009_blog_posts.sql if needed.",
            details: error.message,
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        posts: data || [],
        total: count ?? data?.length ?? 0,
        hasMore: offset + limit < (count ?? 0),
        source: "database",
      });
    }

    const { posts, total, source } = await listBlogPosts({
      category,
      tag,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      posts,
      total,
      hasMore: offset + limit < total,
      source,
    });
  } catch (error) {
    console.error("Error fetching blog posts:", error);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}

const postSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase-kebab-case"),
  excerpt: z.string().trim().min(10).max(500),
  content: z.string().trim().min(20),
  category: z.string().trim().min(2).max(80).default("Skincare Basics"),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  author: z.string().trim().max(80).optional(),
  seo_title: z.string().trim().max(160).optional(),
  seo_description: z.string().trim().max(300).optional(),
  read_time: z.coerce.number().int().min(1).max(60).optional(),
  publish: z.boolean().optional().default(true),
});

function estimateReadTime(html: string) {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/** Create/update a blog post (Glow Pro). */
export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("is_pro, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.is_pro) {
      return NextResponse.json(
        { error: "Glow Pro required to publish blog posts" },
        { status: 403 }
      );
    }

    const body = postSchema.parse(await req.json());
    await ensureBlogSeeded();

    const admin = getSupabaseAdmin();
    const row = {
      title: body.title,
      slug: body.slug,
      excerpt: body.excerpt,
      content: body.content,
      category: body.category,
      tags: body.tags,
      author: body.author || profile.full_name || "GlowAI",
      seo_title: body.seo_title || `${body.title} | GlowAI`,
      seo_description: body.seo_description || body.excerpt,
      read_time: body.read_time || estimateReadTime(body.content),
      is_published: body.publish,
      published_at: body.publish ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await admin
      .from("blog_posts")
      .upsert(row, { onConflict: "slug" })
      .select("*")
      .single();

    if (error) {
      console.error("[blog POST]", error);
      return NextResponse.json(
        {
          error:
            "Could not save post. Apply migration 009_blog_posts.sql (and 000 repair if profiles missing).",
          details: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, post: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid post", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/blog/posts POST]", error);
    return NextResponse.json({ error: "Failed to save post" }, { status: 500 });
  }
}
