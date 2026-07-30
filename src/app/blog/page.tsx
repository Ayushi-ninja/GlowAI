"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Search, ChevronRight, BookOpen } from "lucide-react";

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

interface Category {
  name: string;
  slug: string;
  count: number;
}

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const postsPerPage = 12;

  const handleNewsletterSubscribe = async () => {
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus("loading");
    setNewsletterMessage("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newsletterEmail.trim(), source: "blog" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Subscribe failed");
      setNewsletterStatus("done");
      setNewsletterMessage(data.message || "Subscribed!");
      setNewsletterEmail("");
    } catch (err) {
      setNewsletterStatus("error");
      setNewsletterMessage(err instanceof Error ? err.message : "Subscribe failed");
    }
  };

  useEffect(() => {
    fetchBlogData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchBlogData = async () => {
    try {
      const [postsResponse, categoriesResponse] = await Promise.all([
        fetch('/api/blog/posts'),
        fetch('/api/blog/categories')
      ]);

      if (postsResponse.ok) {
        const postsData = await postsResponse.json();
        setPosts(postsData.posts || []);
      }

      if (categoriesResponse.ok) {
        const categoriesData = await categoriesResponse.json();
        setCategories(categoriesData.categories || []);
      }

    } catch (error) {
      console.error('Error fetching blog data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredPosts = posts.filter(post => {
    const matchesSearch = post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         post.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || post.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalPages = Math.ceil(filteredPosts.length / postsPerPage);
  const paginatedPosts = filteredPosts.slice(
    (currentPage - 1) * postsPerPage,
    currentPage * postsPerPage
  );

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4"></div>
          <p className="text-muted">Loading articles...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-4xl text-charcoal mb-2">
              Skincare Blog
            </h1>
            <p className="text-muted max-w-2xl">
              Expert advice, product reviews, and skincare tips tailored for Indian skin.
              Discover the latest in beauty science and natural remedies.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/blog/admin"
              className="inline-flex items-center justify-center rounded-full border border-rose-light bg-white px-5 py-2.5 text-sm text-charcoal hover:bg-rose-light/40"
            >
              Manage
            </Link>
            <Link
              href="/blog/compose"
              className="inline-flex items-center justify-center rounded-full bg-rose px-5 py-2.5 text-sm text-inverse hover:bg-rose-dark"
            >
              Write article
            </Link>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-card border border-rose-light p-6 mb-8">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose"
              />
            </div>
            
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose"
            >
              <option value="all">All Categories</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name} ({category.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Featured Article */}
        {paginatedPosts.length > 0 && (
          <div className="bg-white rounded-card border border-rose-light p-8 mb-8">
            <div className="flex items-center space-x-2 mb-4">
              <BookOpen className="w-5 h-5 text-rose" />
              <span className="text-sm text-rose font-medium">Featured Article</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h2 className="font-display text-3xl text-charcoal mb-4">
                  {paginatedPosts[0].title}
                </h2>
                <p className="text-muted mb-6 leading-relaxed">
                  {paginatedPosts[0].excerpt}
                </p>
                <div className="flex items-center space-x-4 mb-6">
                  <span className="text-sm text-muted">
                    By {paginatedPosts[0].author}
                  </span>
                  <span className="text-sm text-muted">•</span>
                  <span className="text-sm text-muted">
                    {formatDate(paginatedPosts[0].published_at)}
                  </span>
                  <span className="text-sm text-muted">•</span>
                  <span className="text-sm text-muted">
                    {paginatedPosts[0].read_time} min read
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 mb-6">
                  {paginatedPosts[0].tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="text-xs bg-rose-light text-rose px-2 py-1 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <Link
                  href={`/blog/${paginatedPosts[0].slug}`}
                  className="inline-flex items-center gap-2 rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
                >
                  Read Full Article
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="w-full h-48 bg-rose-light rounded-card flex items-center justify-center">
                <BookOpen className="w-12 h-12 text-rose" />
              </div>
            </div>
          </div>
        )}

        {/* Articles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {paginatedPosts.slice(1).map((post) => (
            <article key={post.id} className="bg-white rounded-card border border-rose-light overflow-hidden">
              <div className="w-full h-48 bg-rose-light flex items-center justify-center">
                <BookOpen className="w-12 h-12 text-rose" />
              </div>
              
              <div className="p-6">
                <div className="flex items-center space-x-2 mb-3">
                  <span className="text-xs bg-sage-light text-sage px-2 py-1 rounded-full">
                    {post.category}
                  </span>
                  <span className="text-xs text-muted">
                    {post.read_time} min read
                  </span>
                </div>
                
                <h3 className="font-display text-xl text-charcoal mb-3 line-clamp-2">
                  {post.title}
                </h3>
                
                <p className="text-muted mb-4 line-clamp-3">
                  {post.excerpt}
                </p>
                
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-muted">
                    {formatDate(post.published_at)}
                  </span>
                  <span className="text-sm text-muted">
                    By {post.author}
                  </span>
                </div>
                
                <div className="flex flex-wrap gap-1 mb-4">
                  {post.tags.slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className="text-xs bg-rose-light text-rose px-2 py-1 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                
                <Link
                  href={`/blog/${post.slug}`}
                  className="inline-flex items-center justify-center w-full rounded-full border border-rose px-4 py-2 text-xs text-rose hover:bg-rose-light transition-colors"
                >
                  Read More
                </Link>
              </div>
            </article>
          ))}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center space-x-2">
            <Button
              variant="outline"
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant={currentPage === page ? "primary" : "outline"}
                onClick={() => setCurrentPage(page)}
                className={currentPage === page ? "bg-rose" : ""}
              >
                {page}
              </Button>
            ))}
            
            <Button
              variant="outline"
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        )}

        {/* Newsletter Signup */}
        <div className="bg-gradient-to-r from-rose to-rose-dark rounded-card p-8 text-inverse">
          <div className="text-center">
            <h2 className="font-display text-2xl mb-4">
              Get Skincare Tips Delivered
            </h2>
            <p className="mb-6 opacity-90">
              Join 50,000+ subscribers and get weekly skincare advice, product reviews, and exclusive content.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email"
                className="flex-1 px-4 py-3 rounded-xl text-charcoal focus:outline-none focus:ring-2 focus:ring-inverse"
              />
              <Button
                className="bg-white text-rose hover:bg-gray-100"
                disabled={newsletterStatus === "loading" || !newsletterEmail.trim()}
                onClick={() => void handleNewsletterSubscribe()}
              >
                {newsletterStatus === "loading" ? "Saving…" : "Subscribe"}
              </Button>
            </div>
            {newsletterMessage && (
              <p
                className={`mt-3 text-sm ${
                  newsletterStatus === "error" ? "text-inverse/90" : "text-inverse/85"
                }`}
              >
                {newsletterMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
