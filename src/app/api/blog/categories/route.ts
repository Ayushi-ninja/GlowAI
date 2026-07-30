export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { BLOG_CATEGORIES, BLOG_SEED_POSTS } from "@/lib/blog/seed-posts";
import { listBlogPosts } from "@/lib/blog/queries";

export async function GET() {
  try {
    const { posts, source } = await listBlogPosts({ limit: 100, offset: 0 });
    const pool = posts.length ? posts : BLOG_SEED_POSTS;

    const counts = new Map<string, number>();
    for (const post of pool) {
      counts.set(post.category, (counts.get(post.category) || 0) + 1);
    }

    const categories =
      BLOG_CATEGORIES.length > 0
        ? BLOG_CATEGORIES.map((c) => ({
            ...c,
            count: counts.get(c.name) ?? c.count ?? 0,
          }))
        : Array.from(counts.entries()).map(([name, count]) => ({
            name,
            slug: name.toLowerCase().replace(/\s+/g, "-"),
            count,
          }));

    return NextResponse.json({
      success: true,
      categories,
      source,
    });
  } catch (error) {
    console.error("Error fetching categories:", error);
    return NextResponse.json(
      { success: true, categories: BLOG_CATEGORIES, source: "seed" },
      { status: 200 }
    );
  }
}
