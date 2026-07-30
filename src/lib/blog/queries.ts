import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { BLOG_SEED_POSTS, type BlogPost } from "@/lib/blog/seed-posts";

function mapRow(row: Record<string, unknown>): BlogPost {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    slug: String(row.slug || ""),
    excerpt: String(row.excerpt || ""),
    content: String(row.content || ""),
    category: String(row.category || "Skincare Basics"),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    read_time: Number(row.read_time) || 5,
    published_at: String(row.published_at || new Date().toISOString()),
    author: String(row.author || "GlowAI"),
    seo_title: String(row.seo_title || row.title || ""),
    seo_description: String(row.seo_description || row.excerpt || ""),
  };
}

/** One-time seed into DB when table is empty (service role). */
export async function ensureBlogSeeded(): Promise<void> {
  try {
    const admin = getSupabaseAdmin();
    const { count } = await admin
      .from("blog_posts")
      .select("id", { count: "exact", head: true });

    if ((count || 0) > 0) return;

    const rows = BLOG_SEED_POSTS.map((p) => ({
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      content: p.content,
      category: p.category,
      tags: p.tags,
      read_time: p.read_time,
      published_at: p.published_at,
      author: p.author,
      seo_title: p.seo_title,
      seo_description: p.seo_description,
      is_published: true,
    }));

    await admin.from("blog_posts").upsert(rows, { onConflict: "slug" });
  } catch (error) {
    console.warn("[blog] ensureBlogSeeded skipped:", error);
  }
}

export async function listBlogPosts(options: {
  category?: string | null;
  tag?: string | null;
  limit?: number;
  offset?: number;
}): Promise<{ posts: BlogPost[]; total: number; source: "database" | "seed" }> {
  const limit = options.limit ?? 20;
  const offset = options.offset ?? 0;

  try {
    await ensureBlogSeeded();
    const supabase = createClient();
    let query = supabase
      .from("blog_posts")
      .select("*", { count: "exact" })
      .eq("is_published", true)
      .not("published_at", "is", null)
      .order("published_at", { ascending: false });

    if (options.category && options.category !== "all") {
      query = query.eq("category", options.category);
    }
    if (options.tag) {
      query = query.contains("tags", [options.tag]);
    }

    const { data, error, count } = await query.range(offset, offset + limit - 1);

    if (!error && data && data.length > 0) {
      return {
        posts: data.map((row) => mapRow(row as Record<string, unknown>)),
        total: count ?? data.length,
        source: "database",
      };
    }
  } catch (error) {
    console.warn("[blog] listBlogPosts DB unavailable:", error);
  }

  let filtered = [...BLOG_SEED_POSTS];
  if (options.category && options.category !== "all") {
    filtered = filtered.filter((p) => p.category === options.category);
  }
  if (options.tag) {
    const t = options.tag.toLowerCase();
    filtered = filtered.filter((p) =>
      p.tags.some((tag) => tag.toLowerCase().includes(t))
    );
  }
  filtered.sort(
    (a, b) =>
      new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  );

  return {
    posts: filtered.slice(offset, offset + limit),
    total: filtered.length,
    source: "seed",
  };
}

export async function getBlogPostBySlug(
  slug: string
): Promise<{ post: BlogPost | null; related: BlogPost[]; source: "database" | "seed" }> {
  try {
    await ensureBlogSeeded();
    const supabase = createClient();
    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (!error && data) {
      const post = mapRow(data as Record<string, unknown>);
      const { data: relatedRows } = await supabase
        .from("blog_posts")
        .select("*")
        .eq("is_published", true)
        .eq("category", post.category)
        .neq("slug", slug)
        .order("published_at", { ascending: false })
        .limit(3);

      return {
        post,
        related: (relatedRows || []).map((row) =>
          mapRow(row as Record<string, unknown>)
        ),
        source: "database",
      };
    }
  } catch (error) {
    console.warn("[blog] getBlogPostBySlug DB unavailable:", error);
  }

  const post = BLOG_SEED_POSTS.find((p) => p.slug === slug) || null;
  const related = post
    ? BLOG_SEED_POSTS.filter(
        (p) => p.category === post.category && p.slug !== slug
      ).slice(0, 3)
    : [];

  return { post, related, source: "seed" };
}
