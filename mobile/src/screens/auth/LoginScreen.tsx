import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { AuthService } from "../../services/AuthService";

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

const LoginScreen: React.FC = ({ navigation }: any) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const goMain = () => {
    navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
  };

  const handleLogin = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Enter your email");
      return;
    }

    setLoading(true);
    try {
      if (mode === "password") {
        if (!password) {
          Alert.alert("Error", "Enter your password");
          return;
        }
        await AuthService.login(email, password);
        goMain();
        return;
      }

      if (!otpSent) {
        await AuthService.sendMagicOtp(email);
        setOtpSent(true);
        Alert.alert("Check your email", "Enter the 6-digit code we sent you.");
        return;
      }

      if (!otp.trim()) {
        Alert.alert("Error", "Enter the OTP code");
        return;
      }
      await AuthService.verifyOtp(email, otp);
      goMain();
    } catch (error) {
      Alert.alert(
        "Sign in failed",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Sign in to continue your skincare journey</Text>
        </View>

        <View style={styles.modeRow}>
          <TouchableOpacity
            onPress={() => {
              setMode("password");
              setOtpSent(false);
            }}
            style={[styles.modeChip, mode === "password" && styles.modeChipActive]}
          >
            <Text style={styles.modeText}>Password</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMode("otp")}
            style={[styles.modeChip, mode === "otp" && styles.modeChipActive]}
          >
            <Text style={styles.modeText}>Email OTP</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Icon
              name="email"
              size={20}
              color={theme.colors.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </View>

          {mode === "password" ? (
            <View style={styles.inputContainer}>
              <Icon
                name="lock"
                size={20}
                color={theme.colors.textSecondary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Icon
                  name={showPassword ? "eye-off" : "eye"}
                  size={20}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          ) : (
            otpSent && (
              <View style={styles.inputContainer}>
                <Icon
                  name="numeric"
                  size={20}
                  color={theme.colors.textSecondary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="6-digit code"
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                />
              </View>
            )
          )}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>
                {mode === "otp" && !otpSent ? "Send code" : "Sign in"}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate("Register")}>
            <Text style={styles.link}>New here? Create an account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  content: { flex: 1, padding: 24, justifyContent: "center" },
  header: { marginBottom: 28 },
  title: { fontSize: 28, fontWeight: "700", color: theme.colors.text },
  subtitle: { marginTop: 8, fontSize: 15, color: theme.colors.textSecondary },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  modeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: theme.colors.surface,
  },
  modeChipActive: { backgroundColor: theme.colors.primary },
  modeText: { color: theme.colors.text, fontSize: 13, fontWeight: "600" },
  form: { gap: 14 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#F2DDD9",
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, paddingVertical: 14, color: theme.colors.text },
  eyeIcon: { padding: 8 },
  button: {
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  link: {
    textAlign: "center",
    marginTop: 16,
    color: theme.colors.primary,
    fontWeight: "500",
  },
});

export default LoginScreen;
