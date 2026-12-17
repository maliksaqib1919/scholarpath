export type VoiceLanguageKey =
  | "en-IN"
  | "hinglish"
  | "hi-IN"
  | "pa-IN"
  | "bn-IN";

export interface VoiceLanguageOption {
  key: VoiceLanguageKey;
  label: string;
  shortLabel: string;
  localeBadge: string;
  recognitionLang: string;
  ttsLocale: string;
}

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  {
    key: "en-IN",
    label: "English (en-IN)",
    shortLabel: "English",
    localeBadge: "en-IN",
    recognitionLang: "en-IN",
    ttsLocale: "en-IN",
  },
  {
    key: "hinglish",
    label: "Hinglish (en-IN / hi-IN)",
    shortLabel: "Hinglish",
    localeBadge: "en-IN / hi-IN",
    recognitionLang: "en-IN",
    ttsLocale: "hi-IN",
  },
  {
    key: "hi-IN",
    label: "हिन्दी / Hindi (hi-IN)",
    shortLabel: "हिन्दी",
    localeBadge: "hi-IN",
    recognitionLang: "hi-IN",
    ttsLocale: "hi-IN",
  },
  {
    key: "pa-IN",
    label: "ਪੰਜਾਬੀ / Punjabi (pa-IN)",
    shortLabel: "ਪੰਜਾਬੀ",
    localeBadge: "pa-IN",
    recognitionLang: "pa-IN",
    ttsLocale: "pa-IN",
  },
  {
    key: "bn-IN",
    label: "বাংলা / Bengali (bn-IN)",
    shortLabel: "বাংলা",
    localeBadge: "bn-IN",
    recognitionLang: "bn-IN",
    ttsLocale: "bn-IN",
  },
];

export function getVoiceLanguageOption(
  key: VoiceLanguageKey
): VoiceLanguageOption {
  return (
    VOICE_LANGUAGES.find((item) => item.key === key) ?? VOICE_LANGUAGES[0]
  );
}

export function prepareTextForSpeech(rawText: string): string {
  return rawText
    .replace(/https?:\/\/\S+/g, "the official portal")
    .replace(/[*_`#>~]/g, " ")
    .replace(/[•▪▫◦]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitIntoSpeechChunks(cleanText: string): string[] {
  if (!cleanText) return [];

  // Split on English & Devanagari/Indic sentence terminators
  const rawSentences = cleanText
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= 180) {
      chunks.push(sentence);
      continue;
    }

    // Break overly long sentences gently on commas/semicolons
    const subParts = sentence.split(/(?<=[,;])\s+/);
    let buffer = "";
    for (const part of subParts) {
      if ((buffer + " " + part).trim().length > 180 && buffer) {
        chunks.push(buffer.trim());
        buffer = part;
      } else {
        buffer = (buffer + " " + part).trim();
      }
    }
    if (buffer) chunks.push(buffer);
  }

  return chunks.length > 0 ? chunks : [cleanText];
}

export function loadSpeechVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve([]);
  }

  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", finish);
      resolve(window.speechSynthesis.getVoices());
    };

    window.speechSynthesis.addEventListener("voiceschanged", finish);
    setTimeout(finish, 800);
  });
}

function scoreVoiceQuality(
  voice: SpeechSynthesisVoice,
  targetLocale: string,
  langKey: VoiceLanguageKey
): number {
  const vLang = voice.lang.toLowerCase();
  const vName = voice.name.toLowerCase();
  const target = targetLocale.toLowerCase();
  const prefix = target.split("-")[0];

  let score = 0;

  if (vLang === target) score += 100;
  else if (vLang.startsWith(prefix)) score += 65;
  else if (langKey === "hinglish" && vLang === "en-in") score += 75;
  else if (vLang === "en-in") score += 30;
  else if (vLang.startsWith("en")) score += 15;
  else return -100;

  // Prefer Neural / Natural / Enhanced / Google / Microsoft voices
  if (vName.includes("natural") || vName.includes("neural")) score += 50;
  if (vName.includes("online")) score += 25;
  if (vName.includes("google")) score += 35;
  if (vName.includes("microsoft")) score += 30;
  if (vName.includes("enhanced") || vName.includes("premium")) score += 35;
  if (!voice.localService) score += 10;

  return score;
}

export function selectBestNeuralVoice(
  voices: SpeechSynthesisVoice[],
  langKey: VoiceLanguageKey
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const opt = getVoiceLanguageOption(langKey);

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;

  for (const voice of voices) {
    const sc = scoreVoiceQuality(voice, opt.ttsLocale, langKey);
    if (sc > bestScore) {
      bestScore = sc;
      best = voice;
    }
  }

  return bestScore > 0 ? best : voices[0];
}

export async function speakChunksWithBrowserNeural(options: {
  text: string;
  langKey: VoiceLanguageKey;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): Promise<() => void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onEnd?.();
    return () => {};
  }

  window.speechSynthesis.cancel();
  const clean = prepareTextForSpeech(options.text);
  const chunks = splitIntoSpeechChunks(clean);

  if (chunks.length === 0) {
    options.onEnd?.();
    return () => {};
  }

  const voices = await loadSpeechVoices();
  const bestVoice = selectBestNeuralVoice(voices, options.langKey);
  const opt = getVoiceLanguageOption(options.langKey);

  let cancelled = false;
  let index = 0;

  const speakNext = () => {
    if (cancelled || index >= chunks.length) {
      if (!cancelled) options.onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = bestVoice?.lang ?? opt.ttsLocale;
    utterance.rate = options.rate ?? 1.02;
    utterance.pitch = 1.0;

    if (bestVoice) {
      utterance.voice = bestVoice;
    }

    if (index === 0) {
      utterance.onstart = () => {
        if (!cancelled) options.onStart?.();
      };
    }

    utterance.onend = () => {
      if (cancelled) return;
      index++;
      if (index < chunks.length) {
        // Slight natural pause between sentences
        setTimeout(speakNext, 110);
      } else {
        options.onEnd?.();
      }
    };

    utterance.onerror = () => {
      if (!cancelled) options.onError?.();
    };

    window.speechSynthesis.speak(utterance);
  };

  speakNext();

  return () => {
    cancelled = true;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    options.onEnd?.();
  };
}
