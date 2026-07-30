"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { CommunityPin, CreatePinInput } from "@/lib/community/types";

function mapPost(post: Record<string, unknown>): CommunityPin {
  const profiles = post.profiles as { full_name?: string; avatar_url?: string } | null;
  const imageUrl = (post.image_url as string | undefined) || undefined;
  const taggedProducts = Array.isArray(post.tagged_products)
    ? (post.tagged_products as unknown[]).map(String)
    : [];
  const taggedConcerns = Array.isArray(post.tagged_concerns)
    ? (post.tagged_concerns as string[])
    : [];

  return {
    id: String(post.id),
    user_id: String(post.user_id ?? ""),
    content: String(post.content ?? ""),
    media_type: "image",
    media_url: imageUrl || "",
    image_url: imageUrl,
    aspect: imageUrl ? "3/4" : "4/3",
    tagged_products: taggedProducts,
    tagged_concerns: taggedConcerns,
    likes_count: Number(post.likes_count ?? 0),
    comments_count: Number(post.comments_count ?? 0),
    saves_count: Number(post.saves_count ?? 0),
    created_at: String(post.created_at ?? new Date().toISOString()),
    user: {
      name: profiles?.full_name || "User",
      avatar_url: profiles?.avatar_url,
    },
    is_liked: Boolean(post.is_liked),
    is_saved: Boolean(post.is_saved),
    is_demo: false,
  };
}

export function useCommunity() {
  const queryClient = useQueryClient();

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useInfiniteQuery({
    queryKey: ["community_posts"],
    queryFn: async ({ pageParam = "" }) => {
      const res = await fetch(`/api/community${pageParam ? `?cursor=${pageParam}` : ""}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return (json.posts as Record<string, unknown>[]).map(mapPost);
    },
    getNextPageParam: (lastPage) => {
      if (lastPage && lastPage.length === 20) {
        return lastPage[lastPage.length - 1].created_at;
      }
      return undefined;
    },
    initialPageParam: "",
    retry: 1,
  });

  const posts = data?.pages.flat() ?? [];

  const createPostMutation = useMutation({
    mutationFn: async (newPost: CreatePinInput): Promise<CommunityPin> => {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPost),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to create post");
      return mapPost(json.post as Record<string, unknown>);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community_posts"] });
    },
  });

  const likePostMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await fetch(`/api/community/${postId}/like`, { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return { postId, ...json };
    },
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: ["community_posts"] });
      const previous = queryClient.getQueryData(["community_posts"]);
      queryClient.setQueryData(["community_posts"], (old: unknown) => {
        if (!old || typeof old !== "object" || !("pages" in old)) return old;
        const typed = old as { pages: CommunityPin[][]; pageParams: unknown[] };
        return {
          ...typed,
          pages: typed.pages.map((page) =>
            page.map((post) =>
              post.id === postId
                ? {
                    ...post,
                    is_liked: !post.is_liked,
                    likes_count: post.is_liked
                      ? Math.max(0, post.likes_count - 1)
                      : post.likes_count + 1,
                  }
                : post
            )
          ),
        };
      });
      return { previous };
    },
    onError: (_err, _postId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["community_posts"], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["community_posts"] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: async ({ postId, content }: { postId: string; content: string }) => {
      const res = await fetch(`/api/community/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.comment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community_posts"] });
    },
  });

  const savePostMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await fetch(`/api/community/${postId}/save`, { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to save");
      return { postId, saved: Boolean(json.saved), count: json.count as number | undefined };
    },
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: ["community_posts"] });
      const previous = queryClient.getQueryData(["community_posts"]);
      queryClient.setQueryData(["community_posts"], (old: unknown) => {
        if (!old || typeof old !== "object" || !("pages" in old)) return old;
        const typed = old as { pages: CommunityPin[][]; pageParams: unknown[] };
        return {
          ...typed,
          pages: typed.pages.map((page) =>
            page.map((post) =>
              post.id === postId
                ? {
                    ...post,
                    is_saved: !post.is_saved,
                    saves_count: post.is_saved
                      ? Math.max(0, post.saves_count - 1)
                      : post.saves_count + 1,
                  }
                : post
            )
          ),
        };
      });
      return { previous };
    },
    onError: (_err, _postId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["community_posts"], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["community_posts"] });
    },
  });

  return {
    posts,
    loading: isLoading,
    isError,
    hasMore: hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    createPost: createPostMutation.mutateAsync,
    likePost: likePostMutation.mutateAsync,
    savePost: savePostMutation.mutateAsync,
    addComment: addCommentMutation.mutateAsync,
  };
}
