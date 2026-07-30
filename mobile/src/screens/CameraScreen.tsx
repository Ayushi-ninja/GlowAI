import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { launchCamera } from "react-native-image-picker";
import { AuthService } from "../services/AuthService";
import { API_BASE_URL } from "../config";

const CameraScreen: React.FC = ({ navigation }: any) => {
  const [uri, setUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const capture = async () => {
    try {
      const result = await launchCamera({
        mediaType: "photo",
        quality: 0.85,
        saveToPhotos: false,
      });
      if (result.didCancel) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        Alert.alert("Error", "No photo captured");
        return;
      }
      setUri(asset.uri);
    } catch {
      Alert.alert("Error", "Could not open camera");
    }
  };

  const upload = async () => {
    if (!uri) return;
    setUploading(true);
    try {
      const token = await AuthService.getAccessToken();
      if (!token) {
        Alert.alert("Sign in required", "Progress photos need a Glow Pro account.");
        return;
      }

      const form = new FormData();
      form.append("photo", {
        uri,
        name: `progress-${Date.now()}.jpg`,
        type: "image/jpeg",
      } as any);

      const res = await fetch(`${API_BASE_URL}/api/user/progress/photos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Upload failed");
      }
      Alert.alert("Uploaded", "Progress photo saved to your dashboard.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again");
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Take Progress Photo</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.preview}>
        {uri ? (
          <Image source={{ uri }} style={styles.previewImage} />
        ) : (
          <Text style={styles.previewText}>Tap capture to open the camera</Text>
        )}
      </View>

      <View style={styles.controls}>
        {!uri ? (
          <TouchableOpacity style={styles.captureButton} onPress={() => void capture()}>
            <View style={styles.captureInner} />
          </TouchableOpacity>
        ) : (
          <View style={styles.row}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => setUri(null)}>
              <Text style={styles.secondaryText}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => void upload()}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryText}>Upload</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 18, fontWeight: "600", color: "#FFFFFF" },
  preview: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1E1E1E",
  },
  previewText: { color: "#FFFFFF", fontSize: 16 },
  previewImage: { width: "100%", height: "100%", resizeMode: "cover" },
  controls: { height: 120, justifyContent: "center", alignItems: "center" },
  captureButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  captureInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#C9847A",
  },
  row: { flexDirection: "row", gap: 16 },
  secondaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#fff",
  },
  secondaryText: { color: "#fff", fontWeight: "600" },
  primaryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: "#C9847A",
    minWidth: 110,
    alignItems: "center",
  },
  primaryText: { color: "#fff", fontWeight: "600" },
});

export default CameraScreen;
