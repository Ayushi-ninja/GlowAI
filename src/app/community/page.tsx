"use client";

import { useAuth } from "@/hooks/useAuth";
import { useCommunity } from "@/hooks/useCommunity";
import { PinBoard } from "@/components/community/PinBoard";

export default function CommunityPage() {
  const { user, profile } = useAuth();
  const {
    posts,
    loading,
    hasMore,
    fetchNextPage,
    isFetchingNextPage,
    createPost,
    likePost,
    savePost,
    addComment,
  } = useCommunity();

  const userName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "You";

  return (
    <PinBoard
      apiPosts={posts}
      loading={loading}
      hasMore={!!hasMore}
      isFetchingNextPage={isFetchingNextPage}
      isAuthenticated={!!user}
      userName={userName}
      onFetchMore={() => {
        void fetchNextPage();
      }}
      onLike={(pinId) => {
        void likePost(pinId);
      }}
      onSave={(pinId) => {
        void savePost(pinId);
      }}
      onCreate={async (input) => createPost(input)}
      onComment={async (postId, content) => {
        await addComment({ postId, content });
      }}
    />
  );
}
