import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { useNavigation } from "@react-navigation/native";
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

type QuestionType = "single" | "multiple" | "number";

interface Question {
  id: string;
  question: string;
  type: QuestionType;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
}

interface QuizAnswer {
  questionId: string;
  type: QuestionType;
  answer: string | string[] | number;
}

const QUESTIONS: Question[] = [
  {
    id: "skinType",
    question: "What's your skin type?",
    type: "single",
    options: [
      { value: "oily", label: "Oily" },
      { value: "dry", label: "Dry" },
      { value: "combination", label: "Combination" },
      { value: "normal", label: "Normal" },
      { value: "sensitive", label: "Sensitive" },
    ],
  },
  {
    id: "concerns",
    question: "Main skin concerns? (select all that apply)",
    type: "multiple",
    options: [
      { value: "acne", label: "Acne" },
      { value: "dark_spots", label: "Dark Spots" },
      { value: "fine_lines", label: "Fine Lines" },
      { value: "oiliness", label: "Oiliness" },
      { value: "dryness", label: "Dryness" },
      { value: "sensitivity", label: "Redness / Sensitivity" },
    ],
  },
  {
    id: "skinTone",
    question: "What's your skin tone?",
    type: "single",
    options: [
      { value: "fair", label: "Fair" },
      { value: "light", label: "Light" },
      { value: "medium", label: "Medium" },
      { value: "olive", label: "Olive" },
      { value: "deep", label: "Deep" },
      { value: "dark", label: "Dark" },
    ],
  },
  {
    id: "age",
    question: "What's your age?",
    type: "number",
    min: 13,
    max: 80,
  },
  {
    id: "climate",
    question: "What climate do you live in?",
    type: "single",
    options: [
      { value: "humid", label: "Humid" },
      { value: "dry", label: "Dry" },
      { value: "tropical", label: "Tropical" },
      { value: "temperate", label: "Temperate" },
      { value: "cold", label: "Cold" },
    ],
  },
  {
    id: "budget",
    question: "What's your monthly skincare budget?",
    type: "single",
    options: [
      { value: "budget", label: "Budget (under ₹1,500)" },
      { value: "mid", label: "Mid (₹1,500–4,000)" },
      { value: "premium", label: "Premium (₹4,000+)" },
    ],
  },
  {
    id: "routineTime",
    question: "How complex should your routine be?",
    type: "single",
    options: [
      { value: "minimal", label: "Minimal (3–4 steps)" },
      { value: "moderate", label: "Moderate (5–6 steps)" },
      { value: "comprehensive", label: "Comprehensive" },
    ],
  },
];

const QuizScreen: React.FC = () => {
  const navigation = useNavigation();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [numberValue, setNumberValue] = useState("25");
  const [isLoading, setIsLoading] = useState(false);
  const [routine, setRoutine] = useState<any>(null);

  const question = QUESTIONS[currentQuestion];

  const canProceed = useMemo(() => {
    if (question.type === "single") return selectedOptions.length === 1;
    if (question.type === "multiple") return selectedOptions.length > 0;
    if (question.type === "number") {
      const n = Number(numberValue);
      return !Number.isNaN(n) && n >= (question.min || 13) && n <= (question.max || 80);
    }
    return false;
  }, [question, selectedOptions, numberValue]);

  const handleOptionSelect = (value: string) => {
    if (question.type === "single") {
      setSelectedOptions([value]);
    } else {
      setSelectedOptions((prev) =>
        prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
      );
    }
  };

  const captureAnswer = (): QuizAnswer => {
    if (question.type === "number") {
      return {
        questionId: question.id,
        type: "number",
        answer: Number(numberValue),
      };
    }
    return {
      questionId: question.id,
      type: question.type,
      answer: question.type === "single" ? selectedOptions[0] : selectedOptions,
    };
  };

  const handleNext = () => {
    const nextAnswers = [...answers.slice(0, currentQuestion), captureAnswer()];
    setAnswers(nextAnswers);

    if (currentQuestion < QUESTIONS.length - 1) {
      const upcoming = currentQuestion + 1;
      setCurrentQuestion(upcoming);
      const existing = nextAnswers[upcoming];
      if (existing) {
        if (existing.type === "number") {
          setNumberValue(String(existing.answer));
          setSelectedOptions([]);
        } else if (existing.type === "single") {
          setSelectedOptions([String(existing.answer)]);
        } else {
          setSelectedOptions(existing.answer as string[]);
        }
      } else {
        setSelectedOptions([]);
        setNumberValue("25");
      }
    } else {
      void submitQuiz(nextAnswers);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion === 0) return;
    const prev = currentQuestion - 1;
    setCurrentQuestion(prev);
    const existing = answers[prev];
    if (!existing) return;
    if (existing.type === "number") {
      setNumberValue(String(existing.answer));
      setSelectedOptions([]);
    } else if (existing.type === "single") {
      setSelectedOptions([String(existing.answer)]);
    } else {
      setSelectedOptions(existing.answer as string[]);
    }
  };

  const submitQuiz = async (finalAnswers: QuizAnswer[]) => {
    setIsLoading(true);
    try {
      const map = Object.fromEntries(finalAnswers.map((a) => [a.questionId, a.answer]));
      const payload = {
        skinType: map.skinType,
        concerns: map.concerns,
        skinTone: map.skinTone,
        age: map.age,
        climate: map.climate,
        budget: map.budget,
        currentProducts: [],
        allergies: [],
        routineTime: map.routineTime || "moderate",
        newToSkincare: false,
      };

      const { data } = await api.post("/api/routine", payload);
      if (!data.success) throw new Error(data.error || "Routine generation failed");
      setRoutine(data.routine);
      Alert.alert("Quiz complete", "Your personalized routine is ready.");
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.response?.data?.error ||
          error?.message ||
          "Failed to generate routine. Is the API and Sera/Ollama running?"
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Sera is building your routine…</Text>
      </View>
    );
  }

  if (routine) {
    const am = routine.am_steps || routine.am_routine || [];
    const pm = routine.pm_steps || routine.pm_routine || [];
    return (
      <ScrollView style={styles.container}>
        <LinearGradient colors={[theme.colors.primary, "#8B4E45"]} style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Icon name="chevron-left" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Your Routine</Text>
          <View style={styles.placeholder} />
        </LinearGradient>
        <View style={styles.content}>
          <Text style={styles.summary}>{routine.skin_summary || "Personalized skincare plan"}</Text>
          <Text style={styles.sectionTitle}>Morning</Text>
          {am.map((step: any, i: number) => (
            <Text key={`am-${i}`} style={styles.stepLine}>
              {i + 1}. {step.step_name || step.name || "Step"} —{" "}
              {step.product?.name || step.primary_product?.name || ""}
            </Text>
          ))}
          <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Evening</Text>
          {pm.map((step: any, i: number) => (
            <Text key={`pm-${i}`} style={styles.stepLine}>
              {i + 1}. {step.step_name || step.name || "Step"} —{" "}
              {step.product?.name || step.primary_product?.name || ""}
            </Text>
          ))}
          <TouchableOpacity
            style={styles.nextButtonFull}
            onPress={() => navigation.navigate("Dashboard" as never)}
          >
            <Text style={styles.nextButtonText}>Go to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={[theme.colors.primary, "#8B4E45"]} style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Icon name="chevron-left" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Skin Quiz</Text>
        <View style={styles.placeholder} />
      </LinearGradient>

      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${((currentQuestion + 1) / QUESTIONS.length) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          Question {currentQuestion + 1} of {QUESTIONS.length}
        </Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.questionText}>{question.question}</Text>

        {question.type === "number" ? (
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={numberValue}
            onChangeText={setNumberValue}
            placeholder="Age"
            placeholderTextColor={theme.colors.textSecondary}
          />
        ) : (
          <View style={styles.optionsContainer}>
            {question.options?.map((option) => {
              const selected = selectedOptions.includes(option.value);
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.optionButton, selected && styles.selectedOption]}
                  onPress={() => handleOptionSelect(option.value)}
                >
                  <View
                    style={[
                      question.type === "multiple" ? styles.checkbox : styles.radioButton,
                      selected && styles.selectedControl,
                    ]}
                  >
                    {selected && question.type === "multiple" && (
                      <Icon name="check" size={14} color="#FFFFFF" />
                    )}
                    {selected && question.type === "single" && (
                      <View style={styles.radioButtonSelected} />
                    )}
                  </View>
                  <Text style={[styles.optionText, selected && styles.selectedOptionText]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.navigationContainer}>
        <TouchableOpacity
          style={[styles.navButton, styles.previousButton, currentQuestion === 0 && styles.disabledButton]}
          onPress={handlePrevious}
          disabled={currentQuestion === 0}
        >
          <Icon
            name="chevron-left"
            size={20}
            color={currentQuestion === 0 ? theme.colors.textSecondary : theme.colors.primary}
          />
          <Text
            style={[
              styles.navButtonText,
              currentQuestion === 0 && styles.disabledButtonText,
            ]}
          >
            Previous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navButton, styles.nextButton, !canProceed && styles.disabledButton]}
          onPress={handleNext}
          disabled={!canProceed}
        >
          <Text
            style={[
              styles.navButtonText,
              styles.nextButtonText,
              !canProceed && styles.disabledButtonText,
            ]}
          >
            {currentQuestion === QUESTIONS.length - 1 ? "Generate" : "Next"}
          </Text>
          <Icon
            name="chevron-right"
            size={20}
            color={canProceed ? "#FFFFFF" : theme.colors.textSecondary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 16, fontSize: 16, color: theme.colors.textSecondary },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: { width: 40, height: 40, justifyContent: "center", alignItems: "center" },
  headerTitle: { fontSize: 20, fontWeight: "600", color: "#FFFFFF" },
  placeholder: { width: 40 },
  progressContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: "#F2DDD9",
  },
  progressBar: { height: 4, backgroundColor: "#F2DDD9", borderRadius: 2, marginBottom: 8 },
  progressFill: { height: "100%", backgroundColor: theme.colors.primary, borderRadius: 2 },
  progressText: { fontSize: 14, color: theme.colors.textSecondary, textAlign: "center" },
  content: { flex: 1, paddingHorizontal: 20, paddingVertical: 24 },
  questionText: {
    fontSize: 20,
    fontWeight: "600",
    color: theme.colors.text,
    lineHeight: 28,
    marginBottom: 24,
  },
  optionsContainer: { gap: 12 },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F2DDD9",
  },
  selectedOption: {
    backgroundColor: `${theme.colors.primary}15`,
    borderColor: theme.colors.primary,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#F2DDD9",
    justifyContent: "center",
    alignItems: "center",
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: "#F2DDD9",
    justifyContent: "center",
    alignItems: "center",
  },
  selectedControl: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  radioButtonSelected: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FFFFFF",
  },
  optionText: { flex: 1, fontSize: 16, color: theme.colors.text, marginLeft: 12 },
  selectedOptionText: { color: theme.colors.primary, fontWeight: "500" },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F2DDD9",
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: theme.colors.text,
  },
  navigationContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: "#F2DDD9",
  },
  navButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  previousButton: { backgroundColor: theme.colors.background },
  nextButton: { backgroundColor: theme.colors.primary },
  nextButtonFull: {
    marginTop: 28,
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  disabledButton: { backgroundColor: theme.colors.background },
  navButtonText: { fontSize: 14, fontWeight: "600", marginHorizontal: 8, color: theme.colors.text },
  nextButtonText: { color: "#FFFFFF", fontWeight: "600" },
  disabledButtonText: { color: theme.colors.textSecondary },
  summary: { fontSize: 16, color: theme.colors.text, marginBottom: 20, lineHeight: 24 },
  sectionTitle: { fontSize: 18, fontWeight: "600", color: theme.colors.text, marginBottom: 8 },
  stepLine: { fontSize: 14, color: theme.colors.textSecondary, marginBottom: 6 },
});

export default QuizScreen;
