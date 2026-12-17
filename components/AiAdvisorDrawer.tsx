"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { MatchResult, Scholarship, StudentProfile } from "@/lib/types";
import {
  getVoiceLanguageOption,
  speakChunksWithBrowserNeural,
  VOICE_LANGUAGES,
  type VoiceLanguageKey,
} from "@/lib/voice";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  source?: string;
}

interface AiAdvisorDrawerProps {
  scholarship: Scholarship;
  profile: StudentProfile;
  matchResult: MatchResult;
}

const QUICK_PROMPTS = [
  "My realistic chances?",
  "SOP structure tips",
  "Hidden costs & visa",
  "4-week action plan",
];

function VoiceWaveform({ mode }: { mode: "listening" | "speaking" }) {
  const barColor = mode === "listening" ? "bg-rose-500" : "bg-indigo-500";
  const heights = ["h-2", "h-4", "h-5", "h-3", "h-4"];

  return (
    <div className="flex items-center gap-1" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={`w-1 rounded-full ${barColor} ${h} animate-pulse`}
          style={{ animationDelay: `${i * 110}ms` }}
        />
      ))}
    </div>
  );
}

export function AiAdvisorDrawer({
  scholarship,
  profile,
  matchResult,
}: AiAdvisorDrawerProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Voice Assistant state
  const [speechSupported, setSpeechSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguageKey>("en-IN");
  const [speechSpeed, setSpeechSpeed] = useState<1 | 1.2>(1);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [ttsEngineLabel, setTtsEngineLabel] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const latestTranscriptRef = useRef("");
  const cancelBrowserSpeechRef = useRef<(() => void) | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Hi! I'm your senior scholarship mentor for ${scholarship.name} (${scholarship.country}). Your match is ${matchResult.chancesTier} (${matchResult.chancesScore}/100). Pick a language below and tap "Ask by Voice" or type a question!`,
    },
  ]);

  const stopAllSpeechAndMic = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    setListening(false);

    cancelBrowserSpeechRef.current?.();
    cancelBrowserSpeechRef.current = null;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    setSpeechSupported(
      Boolean(win.SpeechRecognition || win.webkitSpeechRecognition)
    );

    return () => {
      stopAllSpeechAndMic();
    };
  }, [stopAllSpeechAndMic]);

  const playVoiceReply = useCallback(
    async (text: string) => {
      if (muted) return;

      cancelBrowserSpeechRef.current?.();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      const targetRate = speechSpeed === 1.2 ? 1.2 : 1.02;

      // Try optional Pro ElevenLabs TTS first; seamlessly fall back to Smart Browser Neural Voice
      try {
        const res = await fetch("/api/ai/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            language: voiceLang,
            speed: speechSpeed,
          }),
        });

        const contentType = res.headers.get("Content-Type") ?? "";
        if (res.ok && contentType.includes("audio/")) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          setTtsEngineLabel("ElevenLabs Neural");
          setSpeaking(true);
          audio.onended = () => {
            setSpeaking(false);
            if (audioUrlRef.current) {
              URL.revokeObjectURL(audioUrlRef.current);
              audioUrlRef.current = null;
            }
          };
          audio.onerror = () => setSpeaking(false);
          await audio.play();
          return;
        }
      } catch {
        // Seamless fallback below
      }

      setTtsEngineLabel("Smart Neural Browser Voice");
      const cancelFn = await speakChunksWithBrowserNeural({
        text,
        langKey: voiceLang,
        rate: targetRate,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
      cancelBrowserSpeechRef.current = cancelFn;
    },
    [muted, speechSpeed, voiceLang]
  );

  const handleSend = useCallback(
    async (textToSend?: string, voiceMode = false) => {
      const trimmed = (textToSend ?? input).trim();
      if (!trimmed || sending) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        text: trimmed,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      if (!textToSend) setInput("");
      setSending(true);

      try {
        const res = await fetch("/api/ai/scholarship-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scholarship,
            profile,
            question: trimmed,
            messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
            voiceMode,
            language: voiceLang,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          reply?: string;
          source?: string;
          error?: string;
        };

        const replyText =
          data.reply ??
          data.error ??
          "Could not generate a response right now. Please try again.";

        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: "assistant",
            text: replyText,
            source: data.source,
          },
        ]);

        if (voiceMode) {
          void playVoiceReply(replyText);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-err-${Date.now()}`,
            role: "assistant",
            text: "Network error reaching the AI Discussion Helper. Please retry.",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [input, messages, playVoiceReply, profile, scholarship, sending, voiceLang]
  );

  const unlockMobileSpeech = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const primer = new SpeechSynthesisUtterance(" ");
      primer.volume = 0;
      primer.rate = 1;
      window.speechSynthesis.speak(primer);
    } catch {
      // Ignore if browser blocks silent primer
    }
  }, []);

  const toggleVoiceListening = () => {
    setVoiceError(null);
    unlockMobileSpeech();

    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechSupported(false);
      setVoiceError(
        "Voice recognition isn't supported in this browser. Please use Chrome, Edge, or Safari."
      );
      return;
    }

    stopAllSpeechAndMic();
    latestTranscriptRef.current = "";
    setLiveTranscript("");

    const langConfig = getVoiceLanguageOption(voiceLang);
    const recognition = new SpeechRec();
    recognition.lang = langConfig.recognitionLang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0]?.transcript ?? "";
      }
      const clean = combined.trim();
      latestTranscriptRef.current = clean;
      setLiveTranscript(clean);
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setVoiceError(
          "Microphone access denied. Allow mic permission in your browser settings."
        );
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setVoiceError(`Voice recognition error (${event.error}). Try again.`);
      }
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      const spoken = latestTranscriptRef.current.trim();
      latestTranscriptRef.current = "";
      setLiveTranscript("");
      if (spoken) {
        void handleSend(spoken, true);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setVoiceError("Could not start microphone listening.");
    }
  };

  const panelContent = (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
            {(listening || speaking) && (
              <span
                className={`absolute inset-0 animate-ping rounded-lg ${
                  listening ? "bg-rose-400/40" : "bg-indigo-400/40"
                }`}
              />
            )}
            <Sparkles className="relative h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold leading-tight">
              AI Mentor &amp; Voice Helper
            </div>
            <div className="text-[11px] text-slate-300">
              {ttsEngineLabel ?? scholarship.shortName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Speed Toggle */}
          <button
            type="button"
            onClick={() => setSpeechSpeed((s) => (s === 1 ? 1.2 : 1))}
            className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-slate-100 transition hover:bg-white/20"
            title="Toggle voice playback speed"
          >
            {speechSpeed}x
          </button>

          {/* Mute Toggle */}
          <button
            type="button"
            onClick={() => {
              if (!muted) stopAllSpeechAndMic();
              setMuted((prev) => !prev);
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            title={muted ? "Unmute voice replies" : "Mute voice replies"}
            aria-label={muted ? "Unmute voice replies" : "Mute voice replies"}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-300" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close AI Advisor drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Language Selector + Voice Controls */}
      <div className="space-y-2.5 border-b border-slate-100 bg-indigo-50/60 px-3.5 py-2.5">
        {/* 5-Language Selector Pill Bar */}
        <div className="flex flex-wrap gap-1">
          {VOICE_LANGUAGES.map((lang) => {
            const active = voiceLang === lang.key;
            return (
              <button
                key={lang.key}
                type="button"
                onClick={() => setVoiceLang(lang.key)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-indigo-700"
                }`}
              >
                {lang.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Ask by Voice + Stop / Interrupt + Waveform */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!speechSupported || sending}
              onClick={toggleVoiceListening}
              className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                listening
                  ? "bg-rose-600 text-white shadow-sm shadow-rose-300"
                  : "bg-indigo-600 text-white shadow-sm hover:bg-indigo-700"
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  Tap to Send
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" />
                  🎙️ Ask by Voice
                </>
              )}
            </button>

            {(listening || speaking) && (
              <button
                type="button"
                onClick={stopAllSpeechAndMic}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700 transition hover:bg-rose-50"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop / Interrupt
              </button>
            )}
          </div>

          {(listening || speaking) && (
            <div className="flex items-center gap-2 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              <VoiceWaveform mode={listening ? "listening" : "speaking"} />
              <span className="text-[10px] font-semibold text-slate-600">
                {listening ? "Listening" : "Speaking"}
              </span>
            </div>
          )}
        </div>

        {/* Live Transcript Bubble */}
        {listening && (
          <div className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm">
            <span className="font-bold text-rose-600">
              {getVoiceLanguageOption(voiceLang).shortLabel}:{" "}
            </span>
            {liveTranscript || "Speak naturally — I'm listening..."}
          </div>
        )}

        {!speechSupported && (
          <p className="text-[11px] text-amber-800">
            Voice input isn&apos;t supported in this browser (try Chrome, Edge,
            or Safari). Text chat still works normally.
          </p>
        )}
        {voiceError && (
          <p className="text-[11px] font-medium text-rose-700">{voiceError}</p>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                isUser ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${
                  isUser
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-indigo-600 ring-1 ring-slate-200"
                }`}
              >
                {isUser ? (
                  <User className="h-3.5 w-3.5" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
              </div>
              <div
                className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200/80 bg-slate-50 text-slate-700"
                }`}
              >
                {msg.text}
                {msg.source && (
                  <div className="mt-1.5 text-[10px] font-medium text-slate-400">
                    via {msg.source}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
            <span>Thinking in {getVoiceLanguageOption(voiceLang).shortLabel}...</span>
          </div>
        )}
      </div>

      {/* 4 Quick Prompts */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-2.5">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Quick Prompts
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => void handleSend(prompt, false)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend(undefined, false);
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask in ${getVoiceLanguageOption(voiceLang).shortLabel}...`}
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block">
        <div className="sticky top-20 h-[calc(100vh-6.5rem)]">
          {panelContent}
        </div>
      </aside>

      <div className="fixed bottom-4 right-4 z-40 lg:hidden">
        <button
          type="button"
          onClick={() => {
            unlockMobileSpeech();
            setMobileOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-700"
        >
          <MessageSquare className="h-4 w-4" />
          Voice &amp; AI Helper
        </button>
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="flex h-[85vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl">
            <div className="flex justify-center bg-slate-900 pt-2">
              <span className="h-1 w-10 rounded-full bg-slate-600" />
            </div>
            <div className="min-h-0 flex-1 [&>div]:rounded-none [&>div]:border-0">
              {panelContent}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
