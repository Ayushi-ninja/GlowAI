/**
 * Browser Web Speech helpers for Sera voice mode.
 * STT: SpeechRecognition / webkitSpeechRecognition
 * TTS: speechSynthesis
 */

export type ListenHandlers = {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined";
}

/** Strip markdown / emoji noise so TTS is clearer. */
export function sanitizeForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_~#>]+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    // Strip common emoji / symbol ranges without requiring ES2015 unicode flag
    .replace(/[\u2600-\u27BF]/g, " ")
    .replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Known female / soft assistant voices across Chrome, Edge, Windows, macOS. */
const FEMALE_VOICE_PREFERENCES = [
  // India-focused female voices
  /neerja/i,
  /raveena/i,
  /aditi/i,
  /ananya/i,
  /en-IN-NeerjaNeural/i,
  /Google हिन्दी/i,
  // Smooth English female neural / natural voices
  /Microsoft Aria/i,
  /Microsoft Jenny/i,
  /Microsoft Sonia/i,
  /Microsoft Zira/i,
  /Google UK English Female/i,
  /Google US English Female/i,
  /Samantha/i,
  /Victoria/i,
  /Karen/i,
  /Moira/i,
  /Tessa/i,
  /Fiona/i,
  /Veena/i,
  /Female/i,
];

const MALE_VOICE_HINT = /male|david|mark|ravi|fred|daniel|thomas|george|james|alex(?!a)/i;

function scoreFemaleVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name || "";
  const lang = (voice.lang || "").toLowerCase();
  let score = 0;

  if (MALE_VOICE_HINT.test(name) && !/female/i.test(name)) return -100;

  FEMALE_VOICE_PREFERENCES.forEach((re, index) => {
    if (re.test(name)) {
      // Earlier preferences score higher
      score += 200 - index;
    }
  });

  if (lang.startsWith("en-in")) score += 80;
  else if (lang.startsWith("en-gb")) score += 40;
  else if (lang.startsWith("en-us")) score += 30;
  else if (lang.startsWith("en")) score += 20;
  else if (lang.startsWith("hi")) score += 15;

  // Prefer local/higher-quality voices when flagged
  if ((voice as SpeechSynthesisVoice & { localService?: boolean }).localService) {
    score += 5;
  }

  return score;
}

/** Prefer a clean, smooth female assistant voice (en-IN when available). */
export function pickSeraFemaleVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const ranked = [...voices]
    .map((v) => ({ v, score: scoreFemaleVoice(v) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked[0]) return ranked[0].v;

  // Last resort: any English voice that does not look male
  const softEn = voices.find(
    (v) =>
      (v.lang || "").toLowerCase().startsWith("en") &&
      !MALE_VOICE_HINT.test(v.name || "")
  );
  return softEn || voices[0] || null;
}

function ensureVoicesLoaded(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (!isSpeechSynthesisSupported()) {
      resolve([]);
      return;
    }
    const existing = window.speechSynthesis.getVoices();
    if (existing.length) {
      resolve(existing);
      return;
    }
    const onChange = () => {
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.onvoiceschanged = onChange;
    // Fallback if event never fires
    window.setTimeout(() => {
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices());
    }, 500);
  });
}

/**
 * Start listening. Returns a stop() function.
 * Call stop() to end recognition early.
 */
export function startListening(handlers: ListenHandlers): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    handlers.onError?.("Voice input is not supported in this browser. Please use Chrome.");
    handlers.onEnd?.();
    return () => undefined;
  }

  const recognition = new Ctor();
  recognition.lang = handlers.lang || "en-IN";
  recognition.continuous = handlers.continuous ?? false;
  recognition.interimResults = handlers.interimResults ?? true;
  recognition.maxAlternatives = 1;

  let stopped = false;

  recognition.onresult = (event) => {
    let interim = "";
    let finalText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const piece = result[0]?.transcript || "";
      if (result.isFinal) finalText += piece;
      else interim += piece;
    }
    if (finalText.trim()) {
      handlers.onResult(finalText.trim(), true);
    } else if (interim.trim()) {
      handlers.onResult(interim.trim(), false);
    }
  };

  recognition.onerror = (event) => {
    const code = event.error || "unknown";
    if (code === "aborted" || code === "no-speech") {
      // Benign — user stopped or silence
      return;
    }
    if (code === "not-allowed" || code === "service-not-allowed") {
      handlers.onError?.(
        "Microphone access denied. Allow mic permission in your browser settings."
      );
      return;
    }
    handlers.onError?.(`Voice error: ${code}`);
  };

  recognition.onend = () => {
    if (!stopped) handlers.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    handlers.onError?.("Could not start the microphone. Try again.");
    handlers.onEnd?.();
  }

  return () => {
    stopped = true;
    try {
      recognition.stop();
    } catch {
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    }
  };
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

export type SpeakOptions = {
  lang?: string;
  /** Speech rate — slightly under 1 sounds smoother for an assistant. */
  rate?: number;
  /** Pitch — a touch above 1 reads as warmer / more feminine on many engines. */
  pitch?: number;
  onEnd?: () => void;
};

/**
 * Speak with Sera's clean, smooth female assistant voice.
 * Defaults: en-IN female voice when available, gentle rate + pitch.
 */
export function speak(text: string, options: SpeakOptions = {}): void {
  if (!isSpeechSynthesisSupported()) {
    options.onEnd?.();
    return;
  }

  const cleaned = sanitizeForSpeech(text);
  if (!cleaned) {
    options.onEnd?.();
    return;
  }

  stopSpeaking();

  const run = (voice: SpeechSynthesisVoice | null) => {
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = voice?.lang || options.lang || "en-IN";
    // Clean / smooth assistant defaults
    utter.rate = options.rate ?? 0.92;
    utter.pitch = options.pitch ?? 1.08;
    utter.volume = 1;
    if (voice) utter.voice = voice;

    utter.onend = () => options.onEnd?.();
    utter.onerror = () => options.onEnd?.();

    // Chrome quirk: a tiny pause after cancel improves reliability
    window.setTimeout(() => {
      window.speechSynthesis.speak(utter);
    }, 20);
  };

  const immediate = pickSeraFemaleVoice();
  if (immediate) {
    run(immediate);
    return;
  }

  void ensureVoicesLoaded().then(() => {
    run(pickSeraFemaleVoice());
  });
}
