"use client";

import { useState, useRef, useEffect, useCallback, KeyboardEvent } from "react";
import { useSera } from "@/hooks/useSera";
import { analytics, EVENTS } from "@/lib/analytics";
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  startListening,
  speak,
  stopSpeaking,
} from "@/lib/voice/sera-voice";
import { DARK_PROMPTS, isAfterDark } from "@/lib/after-dark";

type Message = { role: "user" | "sera"; content: string };

type VoiceUiState = "idle" | "listening" | "processing" | "speaking";

const DAY_GREETING =
  "Hi! I'm Sera — your personal skincare guide. Ask me anything about your skin, ingredients, or your GlowAI routine!";
const NIGHT_GREETING =
  "Hey, it's late. How's your skin feeling tonight?";

function initialGreeting(): Message {
  return {
    role: "sera",
    content: isAfterDark() ? NIGHT_GREETING : DAY_GREETING,
  };
}

export function SeraWidget() {
  const [open, setOpen] = useState(false);
  const [afterDark, setAfterDark] = useState(false);
  const [messages, setMessages] = useState<Message[]>([initialGreeting()]);
  const [input, setInput] = useState("");
  const [voiceState, setVoiceState] = useState<VoiceUiState>("idle");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stopListenRef = useRef<(() => void) | null>(null);
  const voiceOriginatedRef = useRef(false);
  const messagesRef = useRef(messages);

  const { chat, loading } = useSera();

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    setVoiceSupported(isSpeechRecognitionSupported());
    const apply = () => {
      const night = isAfterDark();
      setAfterDark(night);
      setMessages((prev) => {
        if (prev.length === 1 && prev[0].role === "sera") {
          return [
            {
              role: "sera",
              content: night ? NIGHT_GREETING : DAY_GREETING,
            },
          ];
        }
        return prev;
      });
    };
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [open, messages, interimTranscript, voiceState]);

  useEffect(() => {
    if (open) {
      analytics.track(EVENTS.SERA_CHAT_OPENED);
      // Preload model in background so the first reply starts sooner
      void fetch("/api/sera/warm", { method: "POST" }).catch(() => {});
    }
  }, [open]);

  const cleanupVoice = useCallback(() => {
    stopListenRef.current?.();
    stopListenRef.current = null;
    stopSpeaking();
    setInterimTranscript("");
    setVoiceState("idle");
  }, []);

  // Cancel listening / TTS when panel closes
  useEffect(() => {
    if (!open) cleanupVoice();
  }, [open, cleanupVoice]);

  useEffect(() => {
    return () => cleanupVoice();
  }, [cleanupVoice]);

  const sendMessage = useCallback(
    async (text: string, fromVoice: boolean) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      stopSpeaking();
      voiceOriginatedRef.current = fromVoice;
      if (fromVoice) setVoiceState("processing");

      const userMsg: Message = { role: "user", content: trimmed };
      const prev = messagesRef.current;
      const nextHistory = [...prev, userMsg];
      analytics.track(EVENTS.SERA_MESSAGE_SENT, {
        message_length: trimmed.length,
        via_voice: fromVoice,
      });
      setMessages(nextHistory);
      setInput("");
      setInterimTranscript("");

      const apiHistory = nextHistory
        .filter(
          (m) =>
            !(
              m.role === "sera" &&
              (m.content === DAY_GREETING || m.content === NIGHT_GREETING)
            )
        )
        .slice(0, -1);

      // Show an empty Sera bubble immediately; fill it as tokens stream in
      setMessages((prevMsgs) => [...prevMsgs, { role: "sera", content: "" }]);

      const reply = await chat(trimmed, apiHistory, (partial) => {
        setMessages((prevMsgs) => {
          const copy = [...prevMsgs];
          const last = copy[copy.length - 1];
          if (last?.role === "sera") {
            copy[copy.length - 1] = { role: "sera", content: partial };
          }
          return copy;
        });
      });

      const replyText =
        reply ?? "Sorry, I couldn’t process that. Please try again.";

      setMessages((prevMsgs) => {
        const copy = [...prevMsgs];
        const last = copy[copy.length - 1];
        if (last?.role === "sera") {
          copy[copy.length - 1] = { role: "sera", content: replyText };
          return copy;
        }
        return [...copy, { role: "sera", content: replyText }];
      });

      if (fromVoice && voiceOriginatedRef.current && isSpeechSynthesisSupported()) {
        setVoiceState("speaking");
        speak(replyText, {
          lang: "en-IN",
          rate: 0.92,
          pitch: 1.08,
          onEnd: () => setVoiceState("idle"),
        });
      } else {
        setVoiceState("idle");
      }
    },
    [chat, loading]
  );

  const handleSend = async () => {
    voiceOriginatedRef.current = false;
    stopSpeaking();
    setVoiceState("idle");
    await sendMessage(input, false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleMicToggle = () => {
    setVoiceError(null);

    if (!voiceSupported) {
      setVoiceError("Voice not supported in this browser — use Chrome for mic + speech.");
      return;
    }

    // Stop if already listening
    if (voiceState === "listening") {
      stopListenRef.current?.();
      stopListenRef.current = null;
      setVoiceState("idle");
      return;
    }

    // Stop TTS if speaking, then start mic
    if (voiceState === "speaking") {
      stopSpeaking();
      setVoiceState("idle");
    }

    if (loading || voiceState === "processing") return;

    stopSpeaking();
    setInterimTranscript("");
    setVoiceState("listening");

    let finalBuffer = "";

    stopListenRef.current = startListening({
      lang: "en-IN",
      continuous: false,
      interimResults: true,
      onResult: (transcript, isFinal) => {
        if (isFinal) {
          finalBuffer = transcript;
          setInterimTranscript(transcript);
          // End recognition after a final result
          stopListenRef.current?.();
          stopListenRef.current = null;
          void sendMessage(transcript, true);
        } else {
          setInterimTranscript(transcript);
        }
      },
      onError: (message) => {
        setVoiceError(message);
        setVoiceState("idle");
        stopListenRef.current = null;
      },
      onEnd: () => {
        stopListenRef.current = null;
        // If we got a final transcript via onResult, sendMessage already ran.
        // If only interim / silence, reset UI.
        if (!finalBuffer) {
          setVoiceState((s) => (s === "listening" ? "idle" : s));
          setInterimTranscript("");
        }
      },
    });
  };

  const handleStopSpeaking = () => {
    stopSpeaking();
    setVoiceState("idle");
  };

  const statusLabel =
    voiceState === "listening"
      ? "Listening… tap mic to stop"
      : voiceState === "processing"
      ? "Sera is thinking…"
      : voiceState === "speaking"
      ? "Sera is speaking…"
      : null;

  return (
    <>
      {open && (
        <div
          className="glow-card"
          style={{
            position: "fixed",
            bottom: 92,
            right: 24,
            width: 340,
            height: 480,
            background: "rgb(var(--color-cream))",
            borderRadius: 22,
            zIndex: 1000,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
          role="dialog"
          aria-label="Chat with Sera"
        >
          {/* Header */}
          <div
            style={{
              background:
                "linear-gradient(135deg, rgb(var(--color-rose)), rgb(var(--color-rose-dark)))",
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexShrink: 0,
              position: "relative",
            }}
          >
            <div className="soft-float" style={{ position: "relative", flexShrink: 0 }}>
              <img
                src="/sera-avatar.png"
                alt=""
                width={36}
                height={36}
                aria-hidden
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "2px solid rgb(var(--color-inverse) / 0.7)",
                  background: "rgb(var(--color-cream))",
                  boxShadow: "0 0 16px rgb(var(--color-inverse) / 0.35)",
                }}
              />
              {(voiceState === "listening" || voiceState === "speaking") && (
                <span
                  aria-hidden
                  style={{
                    position: "absolute",
                    bottom: -1,
                    right: -1,
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background:
                      voiceState === "listening"
                        ? "rgb(var(--color-sage))"
                        : "rgb(var(--color-gold))",
                    border: "1.5px solid rgb(var(--color-inverse))",
                    boxShadow: "0 0 8px currentColor",
                  }}
                />
              )}
            </div>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  color: "rgb(var(--color-inverse))",
                  fontSize: 15,
                  fontWeight: 500,
                  lineHeight: 1.2,
                }}
              >
                Sera ✦
              </div>
              <div
                style={{
                  color: "rgb(var(--color-inverse) / 0.85)",
                  fontSize: 11,
                  lineHeight: 1.2,
                }}
              >
                {statusLabel || "Your glow guide"}
              </div>
            </div>
            {voiceState === "speaking" && (
              <button
                type="button"
                onClick={handleStopSpeaking}
                aria-label="Stop speaking"
                title="Stop speaking"
                style={{
                  background: "rgb(var(--color-inverse) / 0.2)",
                  border: "none",
                  color: "rgb(var(--color-inverse))",
                  fontSize: 11,
                  cursor: "pointer",
                  borderRadius: 999,
                  padding: "4px 10px",
                }}
              >
                Mute
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Sera chat"
              style={{
                background: "none",
                border: "none",
                color: "rgb(var(--color-inverse))",
                fontSize: 20,
                cursor: "pointer",
                lineHeight: 1,
                padding: 4,
              }}
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                }}
              >
                <div
                  style={{
                    maxWidth: "82%",
                    padding: "8px 12px",
                    borderRadius:
                      msg.role === "user"
                        ? "16px 16px 4px 16px"
                        : "16px 16px 16px 4px",
                    background:
                      msg.role === "user"
                        ? "#2C2420"
                        : "linear-gradient(160deg, rgb(var(--color-surface)), rgb(var(--color-rose-light) / 0.45))",
                    color:
                      msg.role === "user"
                        ? "#F3EDE6"
                        : "rgb(var(--color-charcoal))",
                    border:
                      msg.role === "sera"
                        ? "0.5px solid rgb(var(--color-rose) / 0.25)"
                        : "none",
                    boxShadow:
                      msg.role === "sera"
                        ? "0 4px 14px rgb(var(--color-rose) / 0.1)"
                        : "none",
                    fontSize: 13,
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {msg.content ||
                    (loading && msg.role === "sera" ? (
                      <span style={{ opacity: 0.55 }}>Sera is typing…</span>
                    ) : (
                      ""
                    ))}
                  {loading &&
                    msg.role === "sera" &&
                    msg === messages[messages.length - 1] && (
                      <span
                        aria-hidden
                        style={{
                          display: "inline-block",
                          width: 6,
                          height: 12,
                          marginLeft: 2,
                          background: "rgb(var(--color-rose))",
                          animation: "pulse 1s ease-in-out infinite",
                          verticalAlign: "text-bottom",
                        }}
                      />
                    )}
                </div>
              </div>
            ))}

            {voiceState === "listening" && interimTranscript && (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <div
                  style={{
                    maxWidth: "82%",
                    padding: "8px 12px",
                    borderRadius: "16px 16px 4px 16px",
                    background: "rgb(var(--color-charcoal) / 0.55)",
                    color: "rgb(var(--color-cream))",
                    fontSize: 13,
                    lineHeight: 1.5,
                    fontStyle: "italic",
                  }}
                >
                  {interimTranscript}
                </div>
              </div>
            )}

            {(loading || voiceState === "processing") &&
              messages[messages.length - 1]?.role !== "sera" && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: "16px 16px 16px 4px",
                    background:
                      "linear-gradient(160deg, rgb(var(--color-surface)), rgb(var(--color-rose-light) / 0.45))",
                    border: "0.5px solid rgb(var(--color-rose) / 0.25)",
                    color: "rgb(var(--color-muted))",
                    fontSize: 13,
                    fontStyle: "italic",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span className="sparkle" style={{ position: "relative", width: 8, height: 8 }} />
                  Sera is thinking…
                </div>
              </div>
            )}

            {voiceError && (
              <p
                style={{
                  fontSize: 11,
                  color: "rgb(var(--color-rose))",
                  margin: 0,
                  lineHeight: 1.4,
                }}
              >
                {voiceError}
              </p>
            )}

            {!voiceSupported && (
              <p
                style={{
                  fontSize: 11,
                  color: "rgb(var(--color-muted))",
                  margin: 0,
                  lineHeight: 1.4,
                }}
              >
                Voice not supported in this browser — use Chrome for mic input. Text chat still works.
              </p>
            )}

            <div ref={messagesEndRef} />
          </div>

          {afterDark && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                padding: "8px 12px 0",
                flexShrink: 0,
              }}
            >
              {DARK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    void (async () => {
                      await sendMessage(prompt, false);
                      void fetch("/api/sera/recovery", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ confessionType: prompt }),
                      }).catch(() => {});
                    })();
                  }}
                  style={{
                    fontSize: 11,
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "0.5px solid rgb(var(--color-rose) / 0.4)",
                    background: "rgb(var(--color-rose-light) / 0.45)",
                    color: "rgb(var(--color-charcoal))",
                    cursor: "pointer",
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input + mic */}
          <div
            style={{
              borderTop: "0.5px solid rgb(var(--color-charcoal) / 0.12)",
              padding: "10px 12px",
              display: "flex",
              gap: 8,
              alignItems: "flex-end",
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={handleMicToggle}
              disabled={loading || voiceState === "processing"}
              aria-label={
                voiceState === "listening" ? "Stop listening" : "Talk to Sera"
              }
              title={
                voiceSupported
                  ? voiceState === "listening"
                    ? "Stop listening"
                    : "Hold conversation — tap to speak"
                  : "Voice not supported"
              }
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background:
                  voiceState === "listening"
                    ? "rgb(var(--color-charcoal))"
                    : voiceSupported
                    ? "rgb(var(--color-sage))"
                    : "rgb(var(--color-sage) / 0.35)",
                border:
                  voiceState === "listening"
                    ? "2px solid rgb(var(--color-rose))"
                    : "none",
                cursor:
                  loading || voiceState === "processing" || !voiceSupported
                    ? "not-allowed"
                    : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxShadow:
                  voiceState === "listening"
                    ? "0 0 0 4px rgb(var(--color-rose) / 0.25)"
                    : "none",
                transition: "background 0.2s, box-shadow 0.2s",
              }}
            >
              <MicIcon listening={voiceState === "listening"} />
            </button>

            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                voiceState === "listening"
                  ? "Listening…"
                  : "Ask Sera anything…"
              }
              rows={1}
              style={{
                flex: 1,
                resize: "none",
                border: "1px solid rgb(var(--color-charcoal) / 0.15)",
                borderRadius: 100,
                padding: "8px 14px",
                fontSize: 13,
                fontFamily: "inherit",
                background: "rgb(var(--color-surface))",
                color: "rgb(var(--color-charcoal))",
                outline: "none",
                lineHeight: 1.4,
                maxHeight: 80,
                overflowY: "auto",
              }}
              disabled={loading || voiceState === "listening"}
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={
                loading ||
                !input.trim() ||
                voiceState === "listening" ||
                voiceState === "processing"
              }
              aria-label="Send message"
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background:
                  loading || !input.trim() || voiceState === "listening"
                    ? "rgb(var(--color-rose) / 0.4)"
                    : "rgb(var(--color-rose))",
                border: "none",
                cursor:
                  loading || !input.trim() || voiceState === "listening"
                    ? "not-allowed"
                    : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                transition: "background 0.2s",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path
                  d="M2 8L14 2L8 14L7 9L2 8Z"
                  fill="rgb(var(--color-inverse))"
                  stroke="rgb(var(--color-inverse))"
                  strokeWidth="0.5"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Chat with Sera"
        className={open ? undefined : "aura-pulse soft-float"}
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          width: 60,
          height: 60,
          borderRadius: "50%",
          background: open ? "#2C2420" : "transparent",
          border: "2px solid rgb(var(--color-inverse))",
          cursor: "pointer",
          padding: 0,
          overflow: "hidden",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "transform 0.2s, background 0.2s",
        }}
      >
        {open ? (
          <span style={{ color: "#F3EDE6", fontSize: 26, lineHeight: 1 }}>×</span>
        ) : (
          <img
            src="/sera-avatar.png"
            alt="Sera"
            width={60}
            height={60}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        )}
      </button>
    </>
  );
}

function MicIcon({ listening }: { listening: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z"
        fill="rgb(var(--color-inverse))"
      />
      <path
        d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.93V21H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.07A7 7 0 0 0 19 11Z"
        fill="rgb(var(--color-inverse))"
        opacity={listening ? 1 : 0.95}
      />
    </svg>
  );
}
