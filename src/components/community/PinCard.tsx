"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Bookmark, Heart, Play } from "lucide-react";
import type { CommunityPin } from "@/lib/community/types";

interface PinCardProps {
  pin: CommunityPin;
  onOpen: () => void;
  onLike: () => void;
  onSave: () => void;
  isAuthenticated: boolean;
}

export function PinCard({ pin, onOpen, onLike, onSave, isAuthenticated }: PinCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hovering, setHovering] = useState(false);
  const hasMedia = Boolean(pin.media_url);

  const onEnter = () => {
    setHovering(true);
    if (pin.media_type === "video" && videoRef.current) {
      void videoRef.current.play().catch(() => undefined);
    }
  };

  const onLeave = () => {
    setHovering(false);
    if (pin.media_type === "video" && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  return (
    <article
      className="group mb-4 break-inside-avoid"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative w-full overflow-hidden rounded-2xl bg-rose-light/40 text-left shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/50"
      >
        <div className="relative w-full" style={{ aspectRatio: pin.aspect || "3/4" }}>
          {pin.media_type === "video" && hasMedia ? (
            <>
              <video
                ref={videoRef}
                src={pin.media_url}
                poster={pin.poster_url}
                muted
                loop
                playsInline
                preload="metadata"
                className="absolute inset-0 h-full w-full object-cover"
              />
              {!hovering && (
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-charcoal/55 px-2.5 py-1 text-[11px] font-medium text-inverse backdrop-blur-sm">
                  <Play className="h-3 w-3 fill-current" />
                  Video
                </span>
              )}
            </>
          ) : hasMedia ? (
            pin.media_url.startsWith("blob:") ||
            pin.media_url.startsWith("data:") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={pin.media_url}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <Image
                src={pin.media_url}
                alt=""
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            )
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-rose-light to-sage-light p-4">
              <p className="line-clamp-4 text-center font-display text-lg italic text-charcoal">
                {pin.content}
              </p>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-charcoal/55 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3 opacity-0 transition group-hover:opacity-100">
          <p className="line-clamp-2 text-sm font-medium text-inverse drop-shadow">
            {pin.content}
          </p>
        </div>
      </button>

      <div className="mt-2 flex items-center gap-2 px-0.5">
        {pin.user.avatar_url ? (
          <Image
            src={pin.user.avatar_url}
            alt=""
            width={24}
            height={24}
            className="h-6 w-6 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-rose text-[10px] font-medium text-inverse">
            {(pin.user.name || "U").charAt(0).toUpperCase()}
          </div>
        )}
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{pin.user.name}</span>
        <button
          type="button"
          aria-label="Like pin"
          disabled={!isAuthenticated && !pin.is_demo}
          onClick={(e) => {
            e.stopPropagation();
            onLike();
          }}
          className={`inline-flex items-center gap-1 text-xs transition ${
            pin.is_liked ? "text-rose" : "text-muted hover:text-rose"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${pin.is_liked ? "fill-current" : ""}`} />
          {pin.likes_count}
        </button>
        <button
          type="button"
          aria-label="Save pin"
          onClick={(e) => {
            e.stopPropagation();
            onSave();
          }}
          className={`transition ${pin.is_saved ? "text-sage" : "text-muted hover:text-sage"}`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${pin.is_saved ? "fill-current" : ""}`} />
        </button>
      </div>
    </article>
  );
}
