"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONCERN_FILTERS } from "@/lib/community/demo-pins";
import { fileToDataUrl } from "@/lib/community/local-pins";
import type { CommunityPin, CreatePinInput } from "@/lib/community/types";

interface CreatePinModalProps {
  isAuthenticated: boolean;
  userName?: string;
  onClose: () => void;
  /** Persist to Supabase when signed in */
  onCreate: (input: CreatePinInput) => Promise<CommunityPin | void>;
  /** Always available — shows pin on the board immediately */
  onCreateLocal: (pin: CommunityPin) => void;
  onRequestSignIn: () => void;
}

function buildLocalPin(input: {
  content: string;
  mediaUrl?: string;
  concerns: string[];
  userName: string;
}): CommunityPin {
  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    user_id: "local",
    content: input.content,
    media_type: "image",
    media_url: input.mediaUrl || "",
    image_url: input.mediaUrl,
    aspect: input.mediaUrl ? "3/4" : "4/3",
    tagged_products: [],
    tagged_concerns: input.concerns,
    likes_count: 0,
    comments_count: 0,
    saves_count: 0,
    created_at: new Date().toISOString(),
    user: { name: input.userName },
    is_demo: false,
  };
}

export function CreatePinModal({
  isAuthenticated,
  userName = "You",
  onClose,
  onCreate,
  onCreateLocal,
  onRequestSignIn,
}: CreatePinModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [concerns, setConcerns] = useState<string[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleConcern = (value: string) => {
    if (value === "all") return;
    setConcerns((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  };

  const onFile = (f: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Please choose an image (JPEG, PNG, or WebP).");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError("Image must be under 5MB.");
      return;
    }
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const resolvePersistableMedia = async (fallbackUrl?: string) => {
    // blob: URLs die on refresh — prefer data URL or remote URL
    if (fallbackUrl && !fallbackUrl.startsWith("blob:")) return fallbackUrl;
    if (file) return fileToDataUrl(file);
    if (preview && !preview.startsWith("blob:")) return preview;
    return undefined;
  };

  const publishLocal = async (mediaUrl?: string) => {
    const persistable = await resolvePersistableMedia(mediaUrl);
    onCreateLocal(
      buildLocalPin({
        content: content.trim(),
        mediaUrl: persistable,
        concerns,
        userName,
      })
    );
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setLoading(true);
    setError(null);

    try {
      // Guest / unsigned — pin locally (persisted in this browser)
      if (!isAuthenticated) {
        await publishLocal();
        return;
      }

      let image_url: string | undefined;
      if (file) {
        try {
          const form = new FormData();
          form.append("file", file);
          const res = await fetch("/api/upload", { method: "POST", body: form });
          const json = await res.json();
          if (!json.success) throw new Error(json.error || "Upload failed");
          image_url = json.url as string;
        } catch {
          // Upload often needs storage credentials — keep a persistable local copy
          await publishLocal();
          return;
        }
      }

      try {
        const created = await onCreate({
          content: content.trim(),
          image_url,
          tagged_concerns: concerns,
        });
        if (created) {
          onCreateLocal(created);
          onClose();
        } else {
          await publishLocal(image_url);
        }
      } catch {
        // API failed — keep pin in this browser so it survives refresh
        await publishLocal(image_url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create pin");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create pin"
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-rose-light bg-surface p-6 shadow-xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-muted hover:bg-rose-light/60 hover:text-charcoal"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-display text-2xl text-charcoal">Create a pin</h2>
        <p className="mt-1 text-sm text-muted">
          {isAuthenticated
            ? "Share a shelfie, tip, or routine moment."
            : "Saved in this browser (survives refresh). Sign in to publish to the shared community."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-rose/50 bg-cream/60 py-10 transition hover:border-rose hover:bg-rose-light/30"
          >
            {preview ? (
              <div className="relative h-48 w-full">
                <Image src={preview} alt="" fill className="object-cover" unoptimized />
              </div>
            ) : (
              <>
                <ImagePlus className="h-8 w-8 text-rose" />
                <span className="mt-2 text-sm text-muted">Add a photo (optional)</span>
              </>
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What’s your glow tip?"
            rows={4}
            required
            className="w-full resize-none rounded-2xl border border-rose-light px-4 py-3 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-rose/40"
          />

          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.16em] text-muted">Concerns</p>
            <div className="flex flex-wrap gap-2">
              {CONCERN_FILTERS.filter((f) => f.value !== "all").map((f) => {
                const active = concerns.includes(f.value);
                return (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => toggleConcern(f.value)}
                    className={`rounded-full px-3 py-1.5 text-xs transition ${
                      active
                        ? "bg-sage text-inverse"
                        : "bg-sage-light/70 text-sage-dark hover:bg-sage-light"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {!isAuthenticated && (
            <p className="text-xs leading-5 text-muted">
              Not signed in — your pin will appear on this board in this browser.{" "}
              <button
                type="button"
                onClick={onRequestSignIn}
                className="font-medium text-rose underline-offset-2 hover:underline"
              >
                Sign in to publish
              </button>
            </p>
          )}

          {error && <p className="text-sm text-rose-dark">{error}</p>}

          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={loading || !content.trim()}>
              {loading ? "Pinning…" : "Publish pin"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
