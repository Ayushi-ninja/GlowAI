import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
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

type Thread = {
  id: string;
  title: string;
  content: string;
  category: string;
  status: string;
  upvotes?: number;
  answer?: { content?: string };
  dermatologist?: { name?: string; credentials?: string };
};

const CATEGORIES = ["Acne", "Pigmentation", "Routine", "Sensitive Skin", "Other"];

const QandAScreen: React.FC = ({ navigation }: any) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);

  const loadThreads = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get("/api/dermatologists/qa");
      setThreads(data.threads || []);
    } catch (e: any) {
      const status = e?.response?.status;
      if (status === 401) setError("Sign in to view Expert Q&A.");
      else if (status === 403) setError("Glow Pro is required for Expert Q&A.");
      else setError(e?.response?.data?.error || "Could not load questions.");
      setThreads([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const submitQuestion = async () => {
    if (!title.trim() || !content.trim()) {
      Alert.alert("Missing info", "Add a title and your question.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/api/dermatologists/qa", {
        title: title.trim(),
        content: content.trim(),
        category,
      });
      setTitle("");
      setContent("");
      setShowForm(false);
      Alert.alert("Submitted", "A dermatologist will review your question.");
      await loadThreads();
    } catch (e: any) {
      Alert.alert(
        "Error",
        e?.response?.data?.error || e?.message || "Failed to submit question"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadThreads();
          }}
          tintColor={theme.colors.primary}
        />
      }
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-left" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Expert Q&A</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Ask a Dermatologist</Text>
          <Text style={styles.cardText}>
            Submit a question and get answers from certified Indian dermatologists.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => setShowForm((v) => !v)}
          >
            <Text style={styles.buttonText}>
              {showForm ? "Hide form" : "New Question"}
            </Text>
          </TouchableOpacity>

          {showForm && (
            <View style={styles.form}>
              <TextInput
                style={styles.input}
                placeholder="Brief title"
                placeholderTextColor={theme.colors.textSecondary}
                value={title}
                onChangeText={setTitle}
              />
              <Text style={styles.label}>Category</Text>
              <View style={styles.chips}>
                {CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.chip, category === c && styles.chipActive]}
                    onPress={() => setCategory(c)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        category === c && styles.chipTextActive,
                      ]}
                    >
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe your concern, routine, and products…"
                placeholderTextColor={theme.colors.textSecondary}
                value={content}
                onChangeText={setContent}
                multiline
              />
              <TouchableOpacity
                style={[styles.button, submitting && { opacity: 0.7 }]}
                onPress={submitQuestion}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent questions</Text>
          {loading ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : error ? (
            <Text style={styles.cardText}>{error}</Text>
          ) : threads.length === 0 ? (
            <Text style={styles.cardText}>No questions yet — be the first.</Text>
          ) : (
            threads.map((thread) => (
              <View key={thread.id} style={styles.thread}>
                <Text style={styles.threadTitle}>{thread.title}</Text>
                <Text style={styles.meta}>
                  {thread.category} · {thread.status}
                  {thread.upvotes ? ` · ${thread.upvotes} upvotes` : ""}
                </Text>
                <Text style={styles.cardText} numberOfLines={3}>
                  {thread.content}
                </Text>
                {thread.answer?.content ? (
                  <Text style={styles.answer}>
                    {thread.dermatologist?.name
                      ? `${thread.dermatologist.name}: `
                      : "Answer: "}
                    {thread.answer.content}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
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
  card: {
    backgroundColor: theme.colors.surface,
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 8,
  },
  cardText: { fontSize: 14, color: theme.colors.textSecondary, marginBottom: 8 },
  button: {
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontWeight: "600" },
  form: { marginTop: 16 },
  input: {
    borderWidth: 1,
    borderColor: "#F2DDD9",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.colors.text,
    marginBottom: 10,
  },
  textArea: { minHeight: 100, textAlignVertical: "top" },
  label: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginBottom: 6,
    fontWeight: "600",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  chip: {
    borderWidth: 1,
    borderColor: "#F2DDD9",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: `${theme.colors.primary}20`,
    borderColor: theme.colors.primary,
  },
  chipText: { fontSize: 12, color: theme.colors.text },
  chipTextActive: { color: theme.colors.primary, fontWeight: "600" },
  thread: {
    borderTopWidth: 1,
    borderTopColor: "#F2DDD9",
    paddingTop: 12,
    marginTop: 12,
  },
  threadTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 4,
  },
  meta: { fontSize: 12, color: theme.colors.textSecondary, marginBottom: 6 },
  answer: {
    marginTop: 8,
    fontSize: 13,
    color: theme.colors.secondary,
    lineHeight: 18,
  },
});

export default QandAScreen;
