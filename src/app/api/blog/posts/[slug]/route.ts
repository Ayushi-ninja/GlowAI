export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getBlogPostBySlug } from "@/lib/blog/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = params.slug;
    if (!slug) {
      return NextResponse.json({ error: "Slug required" }, { status: 400 });
    }

    let result = await getBlogPostBySlug(slug);

    // Allow Glow Pro authors to load drafts for editing
    if (!result.post) {
      const { supabase, user } = await getAuthContext();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_pro")
          .eq("id", user.id)
          .maybeSingle();

        if (profile?.is_pro) {
          const admin = getSupabaseAdmin();
          const { data } = await admin
            .from("blog_posts")
            .select("*")
            .eq("slug", slug)
            .maybeSingle();

          if (data) {
            result = {
              post: {
                id: String(data.id),
                title: String(data.title || ""),
                slug: String(data.slug || ""),
                excerpt: String(data.excerpt || ""),
                content: String(data.content || ""),
                category: String(data.category || "Skincare Basics"),
                tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
                read_time: Number(data.read_time) || 5,
                published_at: String(data.published_at || ""),
                author: String(data.author || "GlowAI"),
                seo_title: String(data.seo_title || data.title || ""),
                seo_description: String(data.seo_description || data.excerpt || ""),
              },
              related: [],
              source: "database",
            };
            return NextResponse.json({
              success: true,
              post: { ...result.post, is_published: data.is_published },
              relatedPosts: [],
              source: "database",
            });
          }
        }
      }
    }

    if (!result.post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      post: result.post,
      relatedPosts: result.related,
      source: result.source,
    });
  } catch (error) {
    console.error("Error fetching blog post:", error);
    return NextResponse.json({ error: "Failed to fetch post" }, { status: 500 });
  }
}

async function requireProAuthor() {
  const { supabase, user } = await getAuthContext();
  if (!user) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_pro")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_pro) {
    return {
      error: NextResponse.json(
        { error: "Glow Pro required to manage blog posts" },
        { status: 403 }
      ),
    };
  }

  return { user };
}

const patchSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  excerpt: z.string().trim().min(10).max(500).optional(),
  content: z.string().trim().min(20).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  is_published: z.boolean().optional(),
});

/** Update or unpublish a post (Glow Pro). */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const auth = await requireProAuthor();
    if ("error" in auth && auth.error) return auth.error;

    const slug = params.slug;
    if (!slug) {
      return NextResponse.json({ error: "Slug required" }, { status: 400 });
    }

    const body = patchSchema.parse(await request.json());
    const admin = getSupabaseAdmin();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.title !== undefined) updates.title = body.title;
    if (body.excerpt !== undefined) updates.excerpt = body.excerpt;
    if (body.content !== undefined) updates.content = body.content;
    if (body.category !== undefined) updates.category = body.category;
    if (body.tags !== undefined) updates.tags = body.tags;

    if (body.is_published !== undefined) {
      updates.is_published = body.is_published;
      updates.published_at = body.is_published ? new Date().toISOString() : null;
    }

    const { data, error } = await admin
      .from("blog_posts")
      .update(updates)
      .eq("slug", slug)
      .select("*")
      .maybeSingle();

    if (error) {
      console.error("[blog PATCH]", error);
      return NextResponse.json(
        { error: "Could not update post", details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, post: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid update", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/blog/posts PATCH]", error);
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
  }
}

/** Soft-unpublish (or hard-delete if ?hard=1). */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const auth = await requireProAuthor();
    if ("error" in auth && auth.error) return auth.error;

    const slug = params.slug;
    if (!slug) {
      return NextResponse.json({ error: "Slug required" }, { status: 400 });
    }

    const hard = new URL(request.url).searchParams.get("hard") === "1";
    const admin = getSupabaseAdmin();

    if (hard) {
      const { error } = await admin.from("blog_posts").delete().eq("slug", slug);
      if (error) {
        return NextResponse.json(
          { error: "Could not delete post", details: error.message },
          { status: 500 }
        );
      }
      return NextResponse.json({ success: true, deleted: true });
    }

    const { data, error } = await admin
      .from("blog_posts")
      .update({
        is_published: false,
        published_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", slug)
      .select("id, slug, is_published")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Could not unpublish post", details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, post: data });
  } catch (error) {
    console.error("[/api/blog/posts DELETE]", error);
    return NextResponse.json({ error: "Failed to unpublish post" }, { status: 500 });
  }
}
