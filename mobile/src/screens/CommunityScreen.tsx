import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  ActivityIndicator,
  TextInput,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../services/api";

const theme = {
  colors: {
    primary: "#C9847A",
    secondary: "#7A9E87",
    accent: "#B8935A",
    background: "#FAF7F2",
    surface: "#FFFFFF",
    text: "#2C2420",
    textSecondary: "#8C8078",
  },
};

type Comment = {
  id: string;
  content: string;
  created_at: string;
  profiles?: { full_name?: string } | null;
};

type Post = {
  id: string;
  content: string;
  image_url?: string;
  likes_count?: number;
  comments_count?: number;
  created_at: string;
  liked?: boolean;
  profiles?: { full_name?: string; avatar_url?: string } | null;
};

const CommunityScreen: React.FC = ({ navigation }: any) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commenting, setCommenting] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const { data } = await api.get("/api/community");
      if (!data.success) throw new Error(data.error || "Failed to load");
      setPosts(data.posts || []);
    } catch (e: any) {
      setError(
        e?.response?.data?.error ||
          e?.message ||
          "Could not load community. Check API_BASE_URL and sign-in."
      );
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [])
  );

  const createPost = async () => {
    const content = draft.trim();
    if (content.length < 1) return;
    setPosting(true);
    try {
      const { data } = await api.post("/api/community", { content });
      if (!data.success) throw new Error(data.error || "Post failed");
      setPosts((prev) => [data.post, ...prev]);
      setDraft("");
      setComposerOpen(false);
    } catch (e: any) {
      Alert.alert(
        "Couldn’t post",
        e?.response?.data?.error || e?.message || "Try again after signing in."
      );
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (postId: string) => {
    setLikingId(postId);
    try {
      const { data } = await api.post(`/api/community/${postId}/like`);
      if (!data.success) throw new Error(data.error || "Like failed");
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                liked: data.liked,
                likes_count:
                  typeof data.count === "number" ? data.count : p.likes_count,
              }
            : p
        )
      );
    } catch (e: any) {
      Alert.alert(
        "Couldn’t like",
        e?.response?.data?.error || e?.message || "Sign in and try again."
      );
    } finally {
      setLikingId(null);
    }
  };

  const openComments = async (postId: string) => {
    setCommentsPostId(postId);
    setCommentDraft("");
    setCommentsLoading(true);
    try {
      const { data } = await api.get(`/api/community/${postId}/comments`);
      if (!data.success) throw new Error(data.error || "Failed to load comments");
      setComments(data.comments || []);
    } catch (e: any) {
      setComments([]);
      Alert.alert(
        "Comments",
        e?.response?.data?.error || e?.message || "Could not load comments."
      );
    } finally {
      setCommentsLoading(false);
    }
  };

  const submitComment = async () => {
    if (!commentsPostId || !commentDraft.trim()) return;
    setCommenting(true);
    try {
      const { data } = await api.post(
        `/api/community/${commentsPostId}/comments`,
        { content: commentDraft.trim() }
      );
      if (!data.success) throw new Error(data.error || "Comment failed");
      setComments((prev) => [...prev, data.comment]);
      setCommentDraft("");
      setPosts((prev) =>
        prev.map((p) =>
          p.id === commentsPostId
            ? { ...p, comments_count: (p.comments_count || 0) + 1 }
            : p
        )
      );
    } catch (e: any) {
      Alert.alert(
        "Couldn’t comment",
        e?.response?.data?.error || e?.message || "Try again."
      );
    } finally {
      setCommenting(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="chevron-left" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Skincare Community</Text>
          <TouchableOpacity onPress={() => setComposerOpen(true)}>
            <Icon name="plus-circle" size={26} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <TouchableOpacity
            style={styles.composeHint}
            onPress={() => setComposerOpen(true)}
          >
            <Text style={styles.composeHintText}>Share a tip or shelfie…</Text>
          </TouchableOpacity>

          {loading && posts.length === 0 ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Couldn’t load feed</Text>
              <Text style={styles.cardText}>{error}</Text>
              <TouchableOpacity style={styles.retry} onPress={() => void load()}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : posts.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>No posts yet</Text>
              <Text style={styles.cardText}>
                Be the first — tap + to share a tip or product find.
              </Text>
            </View>
          ) : (
            posts.map((post) => (
              <View key={post.id} style={styles.card}>
                <Text style={styles.author}>
                  {post.profiles?.full_name || "Community member"}
                </Text>
                <Text style={styles.cardText}>{post.content}</Text>
                {!!post.image_url && (
                  <Image source={{ uri: post.image_url }} style={styles.image} />
                )}
                <View style={styles.meta}>
                  <TouchableOpacity
                    style={styles.metaBtn}
                    disabled={likingId === post.id}
                    onPress={() => void toggleLike(post.id)}
                  >
                    <Icon
                      name={post.liked ? "heart" : "heart-outline"}
                      size={18}
                      color={post.liked ? theme.colors.primary : theme.colors.textSecondary}
                    />
                    <Text style={styles.metaText}>{post.likes_count ?? 0}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.metaBtn}
                    onPress={() => void openComments(post.id)}
                  >
                    <Icon
                      name="comment-outline"
                      size={18}
                      color={theme.colors.textSecondary}
                    />
                    <Text style={styles.metaText}>{post.comments_count ?? 0}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Create post */}
      <Modal visible={composerOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>New post</Text>
            <TextInput
              style={styles.input}
              multiline
              maxLength={2000}
              placeholder="What’s working for your skin?"
              placeholderTextColor={theme.colors.textSecondary}
              value={draft}
              onChangeText={setDraft}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setComposerOpen(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, posting && { opacity: 0.6 }]}
                disabled={posting || !draft.trim()}
                onPress={() => void createPost()}
              >
                <Text style={styles.primaryBtnText}>
                  {posting ? "Posting…" : "Post"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Comments */}
      <Modal visible={!!commentsPostId} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modalCard, { maxHeight: "80%" }]}>
            <View style={styles.commentsHeader}>
              <Text style={styles.cardTitle}>Comments</Text>
              <TouchableOpacity onPress={() => setCommentsPostId(null)}>
                <Icon name="close" size={22} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            {commentsLoading ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <ScrollView style={{ maxHeight: 280 }}>
                {comments.length === 0 ? (
                  <Text style={styles.cardText}>No comments yet — say hi.</Text>
                ) : (
                  comments.map((c) => (
                    <View key={c.id} style={styles.commentRow}>
                      <Text style={styles.author}>
                        {c.profiles?.full_name || "Member"}
                      </Text>
                      <Text style={styles.cardText}>{c.content}</Text>
                    </View>
                  ))
                )}
              </ScrollView>
            )}
            <TextInput
              style={styles.input}
              placeholder="Add a comment…"
              placeholderTextColor={theme.colors.textSecondary}
              value={commentDraft}
              onChangeText={setCommentDraft}
            />
            <TouchableOpacity
              style={[styles.primaryBtn, commenting && { opacity: 0.6 }]}
              disabled={commenting || !commentDraft.trim()}
              onPress={() => void submitComment()}
            >
              <Text style={styles.primaryBtnText}>
                {commenting ? "Sending…" : "Comment"}
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 20, fontWeight: "600", color: theme.colors.text },
  content: { padding: 20 },
  composeHint: {
    backgroundColor: theme.colors.surface,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 14,
  },
  composeHintText: { color: theme.colors.textSecondary, fontSize: 14 },
  card: {
    backgroundColor: theme.colors.surface,
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
  },
  author: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 8,
  },
  cardText: { fontSize: 14, color: theme.colors.textSecondary, lineHeight: 20 },
  image: {
    width: "100%",
    height: 180,
    borderRadius: 12,
    marginTop: 12,
    backgroundColor: "#eee",
  },
  meta: { flexDirection: "row", gap: 20, marginTop: 12 },
  metaBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 12, color: theme.colors.textSecondary },
  retry: {
    marginTop: 12,
    alignSelf: "flex-start",
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  retryText: { color: "#fff", fontWeight: "600" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(44,36,32,0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 36 : 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#F2DDD9",
    borderRadius: 16,
    padding: 12,
    minHeight: 88,
    textAlignVertical: "top",
    color: theme.colors.text,
    marginBottom: 12,
  },
  modalActions: { flexDirection: "row", gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "600" },
  secondaryBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F2DDD9",
  },
  secondaryBtnText: { color: theme.colors.text, fontWeight: "600" },
  commentsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  commentRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F2DDD9",
  },
});

export default CommunityScreen;
