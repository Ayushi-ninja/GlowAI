"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Calendar, User, Share2, Bookmark, ChevronLeft } from "lucide-react";
import { sanitizeHtml } from "@/lib/sanitize-html";

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  read_time: number;
  published_at: string;
  author: string;
  featured_image?: string;
  seo_title: string;
  seo_description: string;
}

interface RelatedPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  read_time: number;
  published_at: string;
}

export default function BlogPostPage() {
  const params = useParams();
  const slug = params.slug as string;
  
  const [post, setPost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<RelatedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (slug) {
      fetchPost();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const fetchPost = async () => {
    try {
      const response = await fetch(`/api/blog/posts/${slug}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Article not found');
        }
        throw new Error('Failed to fetch article');
      }

      const data = await response.json();
      setPost(data.post);
      setRelatedPosts(data.relatedPosts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const handleShare = async () => {
    if (typeof window !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: post?.title,
          text: post?.excerpt,
          url: window.location.href,
        });
      } catch (error) {
        console.error('Error sharing:', error);
        copyToClipboard();
      }
    } else {
      copyToClipboard();
    }
  };

  const copyToClipboard = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4"></div>
          <p className="text-muted">Loading article...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="bg-rose-light border border-rose rounded-card p-8 max-w-md mx-6">
          <h2 className="font-display text-2xl text-charcoal mb-4">
            Article Not Found
          </h2>
          <p className="text-muted mb-6">{error}</p>
          <Link href="/blog" className="inline-flex items-center justify-center w-full rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors">
            Back to Blog
          </Link>
        </div>
      </div>
    );
  }

  if (!post) {
    return null;
  }

  return (
    <div className="min-h-screen bg-cream">
      {/* Header */}
      <div className="bg-white border-b border-rose-light">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <Link
            href="/blog"
            className="inline-flex items-center space-x-2 rounded-full px-3 py-2 text-sm text-muted hover:text-charcoal hover:bg-rose-light transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Blog</span>
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Article Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-2 mb-4">
            <span className="text-xs bg-sage-light text-sage px-2 py-1 rounded-full">
              {post.category}
            </span>
            <span className="text-xs text-muted">
              {post.read_time} min read
            </span>
          </div>
          
          <h1 className="font-display text-4xl text-charcoal mb-4">
            {post.title}
          </h1>
          
          <p className="text-muted text-lg mb-6">
            {post.excerpt}
          </p>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-rose" />
                <span className="text-sm text-charcoal">{post.author}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-rose" />
                <span className="text-sm text-charcoal">{formatDate(post.published_at)}</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <Button variant="outline" size="sm" onClick={handleShare} aria-label="Share article">
                <Share2 className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" aria-label="Bookmark article">
                <Bookmark className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Featured Image */}
        <div className="w-full h-64 bg-rose-light rounded-card mb-8 flex items-center justify-center">
          <span className="text-muted">Featured Image</span>
        </div>

        {/* Article Content */}
        <div className="prose prose-lg max-w-none mb-8">
          <div
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content) }}
            className="text-charcoal leading-relaxed"
          />
        </div>

        {/* Tags */}
        <div className="mb-8">
          <h3 className="font-display text-xl text-charcoal mb-4">Tags</h3>
          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="text-sm bg-rose-light text-rose px-3 py-1 rounded-full"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Related Articles */}
        {relatedPosts.length > 0 && (
          <div className="border-t border-rose-light pt-8">
            <h3 className="font-display text-2xl text-charcoal mb-6">Related Articles</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {relatedPosts.map((relatedPost) => (
                <div key={relatedPost.id} className="bg-white rounded-card border border-rose-light p-6">
                  <h4 className="font-medium text-charcoal mb-2 line-clamp-2">
                    {relatedPost.title}
                  </h4>
                  <p className="text-muted text-sm mb-4 line-clamp-3">
                    {relatedPost.excerpt}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted">
                      {formatDate(relatedPost.published_at)}
                    </span>
                    <span className="text-xs text-muted">
                      {relatedPost.read_time} min read
                    </span>
                  </div>
                  <Link
                    href={`/blog/${relatedPost.slug}`}
                    className="mt-4 inline-flex items-center justify-center w-full rounded-full border border-rose px-4 py-2 text-xs text-rose hover:bg-rose-light transition-colors"
                  >
                    Read More
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Newsletter CTA */}
        <div className="bg-gradient-to-r from-rose to-rose-dark rounded-card p-8 text-inverse mt-8">
          <div className="text-center">
            <h3 className="font-display text-2xl mb-4">
              Enjoyed this article?
            </h3>
            <p className="mb-6 opacity-90">
              Get more skincare tips and expert advice delivered to your inbox weekly.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 px-4 py-3 rounded-xl text-charcoal focus:outline-none focus:ring-2 focus:ring-inverse"
              />
              <Button className="bg-white text-rose hover:bg-gray-100">
                Subscribe
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
