import type { CommunityPin } from "./types";

const STORAGE_KEY = "glowai_community_local_pins_v1";
const MAX_PINS = 40;

export function loadLocalPins(): CommunityPin[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CommunityPin[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalPins(pins: CommunityPin[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pins.slice(0, MAX_PINS)));
  } catch {
    // Quota exceeded (large data URLs) — keep newest fewer pins
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pins.slice(0, 10)));
    } catch {
      /* ignore */
    }
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}
