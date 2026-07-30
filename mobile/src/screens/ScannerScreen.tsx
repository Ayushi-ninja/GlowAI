import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
  ScrollView,
} from "react-native";
import { launchCamera, launchImageLibrary } from "react-native-image-picker";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { useNavigation } from "@react-navigation/native";
import RNFS from "react-native-fs";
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

async function fileToBase64(uri: string) {
  const path = uri.startsWith("file://") ? uri.replace("file://", "") : uri;
  return RNFS.readFile(path, "base64");
}

const ScannerScreen: React.FC = () => {
  const navigation = useNavigation();
  const [isScanning, setIsScanning] = useState(false);
  const [isOcr, setIsOcr] = useState(false);
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [scanResult, setScanResult] = useState<any>(null);
  const [ocrNote, setOcrNote] = useState<string | null>(null);

  const runScan = async (name: string, brandName: string) => {
    setIsScanning(true);
    setScanResult(null);
    try {
      const { data } = await api.post("/api/scanner", {
        products: [{ name, brand: brandName || "Unknown" }],
        skinType: "combination",
      });
      if (!data.success) throw new Error(data.error || "Scan failed");
      setScanResult(data.scan);
    } catch (error: any) {
      const msg =
        error?.response?.data?.error ||
        error?.message ||
        "Failed to scan. Is the API running and are you signed in?";
      Alert.alert("Scanner", msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleManualScan = () => {
    if (!productName.trim()) {
      Alert.alert("Error", "Enter a product name");
      return;
    }
    void runScan(productName.trim(), brand.trim() || "Unknown");
  };

  const runOcr = async (uri: string) => {
    setIsOcr(true);
    setOcrNote(null);
    try {
      const base64 = await fileToBase64(uri);
      const { data } = await api.post("/api/scanner/ocr", {
        image_base64: base64,
      });

      if (!data.success) throw new Error(data.error || "OCR failed");

      const extracted = data.extracted || {};
      if (extracted.product_name) setProductName(extracted.product_name);
      if (extracted.brand && extracted.brand !== "Unknown") setBrand(extracted.brand);
      if (Array.isArray(extracted.ingredients) && extracted.ingredients.length) {
        setIngredientsText(extracted.ingredients.join(", "));
      }

      if (data.needs_manual_entry || !extracted.product_name) {
        setOcrNote(
          extracted.notes ||
            data.vision_error ||
            "Could not read the label clearly — enter product details below."
        );
      } else {
        setOcrNote(
          `Detected “${extracted.product_name}” (${Math.round((extracted.confidence || 0) * 100)}% confidence). Tap Scan to analyze.`
        );
        if (extracted.product_name) {
          await runScan(extracted.product_name, extracted.brand || "Unknown");
        }
      }
    } catch (error: any) {
      setOcrNote(
        error?.response?.data?.error ||
          error?.message ||
          "OCR unavailable. Enter the product manually."
      );
    } finally {
      setIsOcr(false);
    }
  };

  const handleCameraScan = async () => {
    try {
      const result = await launchCamera({
        mediaType: "photo",
        quality: 0.7,
        includeBase64: false,
      });
      const uri = result.assets?.[0]?.uri;
      if (uri) await runOcr(uri);
    } catch {
      Alert.alert("Error", "Failed to open camera");
    }
  };

  const handleGalleryScan = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: "photo",
        quality: 0.7,
      });
      const uri = result.assets?.[0]?.uri;
      if (uri) await runOcr(uri);
    } catch {
      Alert.alert("Error", "Failed to open gallery");
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-left" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Product Scanner</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.scanOptions}>
          <TouchableOpacity style={styles.scanOption} onPress={handleCameraScan} disabled={isOcr}>
            {isOcr ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <Icon name="camera" size={40} color={theme.colors.primary} />
            )}
            <Text style={styles.scanOptionTitle}>Photo of label</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.scanOption} onPress={handleGalleryScan} disabled={isOcr}>
            <Icon name="image" size={40} color={theme.colors.secondary} />
            <Text style={styles.scanOptionTitle}>From gallery</Text>
          </TouchableOpacity>
        </View>

        {ocrNote ? <Text style={styles.ocrNote}>{ocrNote}</Text> : null}

        <Text style={styles.sectionLabel}>Product to check</Text>
        <TextInput
          style={styles.input}
          placeholder="Product name (e.g. Niacinamide 10%)"
          value={productName}
          onChangeText={setProductName}
          placeholderTextColor={theme.colors.textSecondary}
        />
        <TextInput
          style={styles.input}
          placeholder="Brand (optional)"
          value={brand}
          onChangeText={setBrand}
          placeholderTextColor={theme.colors.textSecondary}
        />
        <TextInput
          style={[styles.input, styles.ingredientsInput]}
          placeholder="Ingredients (optional, from OCR or paste)"
          value={ingredientsText}
          onChangeText={setIngredientsText}
          placeholderTextColor={theme.colors.textSecondary}
          multiline
        />
        <TouchableOpacity
          style={[styles.button, (isScanning || isOcr) && styles.buttonDisabled]}
          onPress={handleManualScan}
          disabled={isScanning || isOcr}
        >
          {isScanning ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Scan ingredients</Text>
          )}
        </TouchableOpacity>

        {scanResult && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Scan result</Text>
            {typeof scanResult === "object" && scanResult.overall_safety_score != null ? (
              <>
                <Text style={styles.resultText}>
                  Safety score: {scanResult.overall_safety_score}/10
                </Text>
                {(scanResult.conflicts || []).slice(0, 3).map((c: any, i: number) => (
                  <Text key={i} style={styles.resultText}>
                    • [{c.severity}] {c.title}
                  </Text>
                ))}
                {(scanResult.general_tips || []).slice(0, 2).map((t: string, i: number) => (
                  <Text key={`t-${i}`} style={styles.resultText}>
                    Tip: {t}
                  </Text>
                ))}
              </>
            ) : (
              <Text style={styles.resultText}>
                {typeof scanResult === "string"
                  ? scanResult
                  : JSON.stringify(scanResult, null, 2)}
              </Text>
            )}
          </View>
        )}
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
  scanOptions: { flexDirection: "row", gap: 12, marginBottom: 12 },
  scanOption: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    minHeight: 110,
    justifyContent: "center",
  },
  scanOptionTitle: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.text,
    textAlign: "center",
  },
  ocrNote: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginBottom: 12,
    lineHeight: 18,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    color: theme.colors.text,
    borderWidth: 1,
    borderColor: "#F2DDD9",
  },
  ingredientsInput: { minHeight: 72, textAlignVertical: "top" },
  button: {
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: "#fff", fontWeight: "600" },
  resultCard: {
    marginTop: 20,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
  },
  resultTitle: { fontSize: 16, fontWeight: "600", color: theme.colors.text, marginBottom: 8 },
  resultText: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 4 },
});

export default ScannerScreen;
