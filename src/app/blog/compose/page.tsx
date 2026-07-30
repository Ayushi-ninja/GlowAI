"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";

function slugify(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}

function stripHtml(html: string) {
  if (!html.includes("<")) return html;
  return html
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function BlogComposeForm() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editSlug = searchParams.get("slug");
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editSlug));
  const [form, setForm] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    category: "Skincare Basics",
    tags: "",
    publish: true,
  });

  useEffect(() => {
    if (!editSlug || !user) {
      if (!editSlug) setLoadingEdit(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/blog/posts/${editSlug}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Post not found");
        if (cancelled) return;
        const post = data.post;
        setForm({
          title: post.title || "",
          slug: post.slug || editSlug,
          excerpt: post.excerpt || "",
          content: stripHtml(post.content || ""),
          category: post.category || "Skincare Basics",
          tags: Array.isArray(post.tags) ? post.tags.join(", ") : "",
          publish: post.is_published !== false,
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not load post");
      } finally {
        if (!cancelled) setLoadingEdit(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editSlug, user]);

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <h1 className="mb-3 font-display text-3xl text-charcoal">Sign in to write</h1>
        <p className="mb-6 text-muted">
          Glow Pro members can publish educational skincare articles.
        </p>
        <Button onClick={() => router.push("/auth")}>Sign in</Button>
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        slug: form.slug || slugify(form.title),
        excerpt: form.excerpt,
        content: form.content.includes("<")
          ? form.content
          : `<p>${form.content.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br/>")}</p>`,
        category: form.category,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        publish: form.publish,
      };

      const res = editSlug
        ? await fetch(`/api/blog/posts/${editSlug}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: payload.title,
              excerpt: payload.excerpt,
              content: payload.content,
              category: payload.category,
              tags: payload.tags,
              is_published: payload.publish,
            }),
          })
        : await fetch("/api/blog/posts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      toast.success(
        form.publish ? (editSlug ? "Article updated" : "Article published") : "Draft saved"
      );
      router.push(`/blog/${data.post.slug || editSlug}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setSaving(false);
    }
  };

  if (loadingEdit || authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">GlowAI Journal</p>
            <h1 className="mt-1 font-display text-3xl text-charcoal">
              {editSlug ? "Edit article" : "Write an article"}
            </h1>
          </div>
          <div className="flex gap-3 text-sm">
            <Link href="/blog/admin" className="text-muted hover:text-charcoal">
              Admin
            </Link>
            <Link href="/blog" className="text-rose hover:underline">
              ← Blog
            </Link>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-card border border-rose-light bg-white p-6"
        >
          <div>
            <label className="mb-1 block text-sm text-muted">Title</label>
            <input
              required
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  title: e.target.value,
                  slug: editSlug ? f.slug : f.slug || slugify(e.target.value),
                }))
              }
              className="w-full rounded-lg border border-rose-light px-3 py-2 text-charcoal"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted">Slug</label>
            <input
              required
              disabled={Boolean(editSlug)}
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
              className="w-full rounded-lg border border-rose-light px-3 py-2 font-mono text-sm text-charcoal disabled:opacity-60"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="w-full rounded-lg border border-rose-light px-3 py-2 text-charcoal"
            >
              {[
                "Skincare Basics",
                "Product Reviews",
                "Seasonal Care",
                "Acne Treatment",
                "Ingredient Science",
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted">Excerpt</label>
            <textarea
              required
              rows={2}
              value={form.excerpt}
              onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
              className="w-full rounded-lg border border-rose-light px-3 py-2 text-charcoal"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted">Content</label>
            <textarea
              required
              rows={12}
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="Write in plain text or HTML"
              className="w-full rounded-lg border border-rose-light px-3 py-2 text-charcoal"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted">Tags (comma-separated)</label>
            <input
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              className="w-full rounded-lg border border-rose-light px-3 py-2 text-charcoal"
              placeholder="SPF, monsoon, niacinamide"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-charcoal">
            <input
              type="checkbox"
              checked={form.publish}
              onChange={(e) => setForm((f) => ({ ...f, publish: e.target.checked }))}
            />
            Publish immediately
          </label>
          <Button type="submit" disabled={saving} className="w-full">
            {saving
              ? "Saving…"
              : form.publish
                ? editSlug
                  ? "Update article"
                  : "Publish article"
                : "Save draft"}
          </Button>
          <p className="text-center text-xs text-muted">
            Requires Glow Pro and migration 009 (`blog_posts` table).
          </p>
        </form>
      </div>
    </div>
  );
}

export default function BlogComposePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-cream">
          <p className="text-muted">Loading…</p>
        </div>
      }
    >
      <BlogComposeForm />
    </Suspense>
  );
}
