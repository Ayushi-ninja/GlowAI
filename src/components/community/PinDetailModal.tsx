"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Bookmark, Heart, MessageCircle, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CommunityPin } from "@/lib/community/types";

interface PinDetailModalProps {
  pin: CommunityPin;
  isAuthenticated: boolean;
  onClose: () => void;
  onLike: () => void;
  onSave: () => void;
  onComment?: (content: string) => Promise<void>;
}

export function PinDetailModal({
  pin,
  isAuthenticated,
  onClose,
  onLike,
  onSave,
  onComment,
}: PinDetailModalProps) {
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const share = async () => {
    const url = `${window.location.origin}/community#pin=${pin.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onComment || !comment.trim() || pin.is_demo) return;
    setPosting(true);
    try {
      await onComment(comment.trim());
      setComment("");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/65 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pin detail"
        className="relative grid max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-3xl bg-surface shadow-2xl md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 rounded-full bg-charcoal/50 p-2 text-inverse transition hover:bg-charcoal/70"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative min-h-[240px] bg-cream md:min-h-[520px]">
          {pin.media_type === "video" && pin.media_url ? (
            <video
              src={pin.media_url}
              poster={pin.poster_url}
              controls
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : pin.media_url ? (
            pin.media_url.startsWith("blob:") || pin.media_url.startsWith("data:") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pin.media_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <Image src={pin.media_url} alt="" fill className="object-cover" sizes="50vw" />
            )
          ) : (
            <div className="flex h-full min-h-[240px] items-center justify-center p-8">
              <p className="font-display text-2xl italic text-charcoal">{pin.content}</p>
            </div>
          )}
        </div>

        <div className="flex max-h-[92vh] flex-col overflow-y-auto p-5 sm:p-7">
          <div className="flex items-center gap-3">
            {pin.user.avatar_url ? (
              <Image
                src={pin.user.avatar_url}
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose font-medium text-inverse">
                {(pin.user.name || "U").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="font-medium text-charcoal">{pin.user.name}</p>
              {pin.is_demo && (
                <p className="text-xs text-muted">Community inspiration</p>
              )}
            </div>
          </div>

          <p className="mt-5 text-base leading-7 text-charcoal">{pin.content}</p>

          {(pin.tagged_concerns.length > 0 || pin.tagged_products.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {pin.tagged_concerns.map((c) => (
                <span key={c} className="rounded-full bg-sage-light px-2.5 py-1 text-xs text-sage-dark">
                  {c.replace(/_/g, " ")}
                </span>
              ))}
              {pin.tagged_products.map((p) => (
                <span key={p} className="rounded-full bg-rose-light px-2.5 py-1 text-xs text-rose-dark">
                  {p}
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 flex items-center gap-4 border-t border-rose-light pt-4">
            <button
              type="button"
              onClick={onLike}
              disabled={!isAuthenticated && !pin.is_demo}
              className={`inline-flex items-center gap-1.5 text-sm ${
                pin.is_liked ? "text-rose" : "text-muted hover:text-rose"
              }`}
            >
              <Heart className={`h-4 w-4 ${pin.is_liked ? "fill-current" : ""}`} />
              {pin.likes_count}
            </button>
            <span className="inline-flex items-center gap-1.5 text-sm text-muted">
              <MessageCircle className="h-4 w-4" />
              {pin.comments_count}
            </span>
            <button
              type="button"
              onClick={onSave}
              className={`inline-flex items-center gap-1.5 text-sm ${
                pin.is_saved ? "text-sage" : "text-muted hover:text-sage"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${pin.is_saved ? "fill-current" : ""}`} />
              Save
            </button>
            <button
              type="button"
              onClick={share}
              className="ml-auto inline-flex items-center gap-1.5 text-sm text-muted hover:text-rose"
            >
              <Share2 className="h-4 w-4" />
              {copied ? "Copied" : "Share"}
            </button>
          </div>

          {!pin.is_demo && isAuthenticated && onComment && (
            <form onSubmit={submitComment} className="mt-5 space-y-3">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="Add a thoughtful comment…"
                className="w-full resize-none rounded-2xl border border-rose-light bg-cream/50 px-4 py-3 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-rose/40"
              />
              <Button type="submit" size="sm" disabled={posting || !comment.trim()}>
                {posting ? "Posting…" : "Comment"}
              </Button>
            </form>
          )}

          {pin.is_demo && (
            <p className="mt-6 text-xs leading-5 text-muted">
              This is a prop pin for the board preview. Sign in and create your own pin to share a
              real routine or shelfie.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
