"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignInModal } from "@/components/auth/sign-in-modal";
import { CONCERN_FILTERS, DEMO_PINS } from "@/lib/community/demo-pins";
import { loadLocalPins, saveLocalPins } from "@/lib/community/local-pins";
import type { CommunityPin, CreatePinInput } from "@/lib/community/types";
import { PinCard } from "./PinCard";
import { PinDetailModal } from "./PinDetailModal";
import { CreatePinModal } from "./CreatePinModal";

interface PinBoardProps {
  apiPosts: CommunityPin[];
  loading?: boolean;
  hasMore?: boolean;
  isFetchingNextPage?: boolean;
  isAuthenticated: boolean;
  userName?: string;
  onFetchMore?: () => void;
  onLike: (pinId: string, isDemo: boolean) => void;
  onSave?: (pinId: string) => void;
  onCreate: (input: CreatePinInput) => Promise<CommunityPin | void>;
  onComment: (postId: string, content: string) => Promise<void>;
}

export function PinBoard({
  apiPosts,
  hasMore,
  isFetchingNextPage,
  isAuthenticated,
  userName = "You",
  onFetchMore,
  onLike,
  onSave,
  onCreate,
  onComment,
}: PinBoardProps) {
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [localPins, setLocalPins] = useState<CommunityPin[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [demoState, setDemoState] = useState<CommunityPin[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setLocalPins(loadLocalPins());
    setHydrated(true);
    const hash = window.location.hash;
    if (hash.startsWith("#pin=")) {
      setSelectedId(hash.slice(5));
    }
  }, []);

  // Demo pins only when board would otherwise be empty, unless forced off/on via env
  useEffect(() => {
    if (!hydrated) return;
    const flag = process.env.NEXT_PUBLIC_SHOW_DEMO_PINS;
    const forceOff = flag === "false" || flag === "0";
    const forceOn = flag === "true" || flag === "1";
    const empty = apiPosts.length === 0 && localPins.length === 0;
    if (forceOff) {
      setDemoState([]);
    } else if (forceOn || empty) {
      setDemoState(DEMO_PINS);
    } else {
      setDemoState([]);
    }
  }, [hydrated, apiPosts.length, localPins.length]);

  useEffect(() => {
    if (!hydrated) return;
    saveLocalPins(localPins);
  }, [localPins, hydrated]);

  const merged = useMemo(() => {
    const markSaved = (p: CommunityPin): CommunityPin => ({
      ...p,
      is_saved: savedIds.has(p.id) || p.is_saved,
    });
    const all = [
      ...localPins.map(markSaved),
      ...apiPosts.map(markSaved),
      ...demoState.map(markSaved),
    ];
    // Dedupe by id (local echo of API post)
    const seen = new Set<string>();
    const unique = all.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
    if (filter === "all") return unique;
    return unique.filter((p) => p.tagged_concerns.includes(filter));
  }, [apiPosts, demoState, filter, localPins, savedIds]);

  const selected = merged.find((p) => p.id === selectedId) ?? null;

  const handleLike = (pin: CommunityPin) => {
    if (pin.is_demo || pin.id.startsWith("local-")) {
      const toggle = (list: CommunityPin[]) =>
        list.map((p) =>
          p.id === pin.id
            ? {
                ...p,
                is_liked: !p.is_liked,
                likes_count: p.is_liked
                  ? Math.max(0, p.likes_count - 1)
                  : p.likes_count + 1,
              }
            : p
        );
      setDemoState(toggle);
      setLocalPins(toggle);
      return;
    }
    onLike(pin.id, false);
  };

  const handleSave = (pin: CommunityPin) => {
    const isLocalOrDemo = pin.is_demo || pin.id.startsWith("local-") || pin.id.startsWith("demo-");
    if (isLocalOrDemo || !isAuthenticated || !onSave) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(pin.id)) next.delete(pin.id);
        else next.add(pin.id);
        return next;
      });
      const toggleSave = (list: CommunityPin[]) =>
        list.map((p) =>
          p.id === pin.id
            ? {
                ...p,
                is_saved: !p.is_saved,
                saves_count: p.is_saved
                  ? Math.max(0, p.saves_count - 1)
                  : p.saves_count + 1,
              }
            : p
        );
      setDemoState(toggleSave);
      setLocalPins(toggleSave);
      return;
    }
    onSave(pin.id);
  };

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-gold">Glow board</p>
            <h1 className="mt-2 font-display text-4xl text-charcoal sm:text-5xl">Community</h1>
            <p className="mt-2 max-w-xl text-muted">
              A Pinterest-style board of routines, shelfies, and tips — pin your own anytime.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 self-start"
          >
            <Plus className="h-4 w-4" />
            Create pin
          </Button>
        </header>

        <div className="mb-8 flex gap-2 overflow-x-auto pb-1">
          {CONCERN_FILTERS.map((f) => {
            const active = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${
                  active
                    ? "bg-charcoal text-inverse"
                    : "bg-surface text-muted ring-1 ring-rose-light hover:text-charcoal"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {merged.length === 0 ? (
          <div className="rounded-3xl border border-rose-light bg-surface px-6 py-16 text-center">
            <p className="font-display text-2xl text-charcoal">
              {filter === "all" ? "Be the first to pin" : "No pins in this filter"}
            </p>
            <p className="mt-2 text-sm text-muted">
              {filter === "all"
                ? "Share a shelfie, routine tip, or before/after — your pin shows up for the community."
                : "Try another concern or clear the filter."}
            </p>
            {filter === "all" && (
              <Button type="button" className="mt-6" onClick={() => setShowCreate(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create pin
              </Button>
            )}
          </div>
        ) : (
          <div className="columns-2 gap-4 md:columns-3 xl:columns-4">
            {merged.map((pin) => (
              <PinCard
                key={pin.id}
                pin={pin}
                onOpen={() => {
                  setSelectedId(pin.id);
                  window.history.replaceState(null, "", `#pin=${pin.id}`);
                }}
                onLike={() => handleLike(pin)}
                onSave={() => handleSave(pin)}
                isAuthenticated={isAuthenticated}
              />
            ))}
          </div>
        )}

        {hasMore && (
          <div className="mt-10 text-center">
            <Button variant="outline" onClick={onFetchMore} disabled={isFetchingNextPage}>
              {isFetchingNextPage ? "Loading…" : "Load more from community"}
            </Button>
          </div>
        )}
      </div>

      {selected && (
        <PinDetailModal
          pin={selected}
          isAuthenticated={isAuthenticated}
          onClose={() => {
            setSelectedId(null);
            window.history.replaceState(null, "", "/community");
          }}
          onLike={() => handleLike(selected)}
          onSave={() => handleSave(selected)}
          onComment={
            selected.is_demo || selected.id.startsWith("local-")
              ? undefined
              : async (content) => {
                  await onComment(selected.id, content);
                }
          }
        />
      )}

      {showCreate && (
        <CreatePinModal
          isAuthenticated={isAuthenticated}
          userName={userName}
          onClose={() => setShowCreate(false)}
          onCreate={onCreate}
          onCreateLocal={(pin) => {
            setLocalPins((prev) => [pin, ...prev]);
            setSelectedId(pin.id);
          }}
          onRequestSignIn={() => {
            setShowCreate(false);
            setShowSignIn(true);
          }}
        />
      )}

      <SignInModal
        isOpen={showSignIn}
        onClose={() => setShowSignIn(false)}
        returnTo="/community"
        onSuccess={() => {
          setShowSignIn(false);
          setShowCreate(true);
        }}
      />
    </div>
  );
}
