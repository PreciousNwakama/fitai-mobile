import AsyncStorage from "@react-native-async-storage/async-storage";
import Voice, { type SpeechErrorEvent, type SpeechResultsEvent } from "@react-native-voice/voice";
import * as Speech from "expo-speech";
import { NativeModules, Platform } from "react-native";

export type VoiceType = "female" | "male";
export type VoiceSpeedKey = "slow" | "normal" | "fast";

export type VoiceSettings = {
  enabled: boolean;
  autoPlay: boolean;
  voiceType: VoiceType;
  speed: VoiceSpeedKey;
};

type ListeningCallbacks = {
  onStart?: () => void;
  onPartialResult?: (text: string) => void;
  onResult?: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
};

type SpeakingCallbacks = {
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: (message: string) => void;
};

const settingsStorageKey = "fitai:voice-settings:v1";

export const defaultVoiceSettings: VoiceSettings = {
  enabled: true,
  autoPlay: true,
  voiceType: "female",
  speed: "normal"
};

const speedRates: Record<VoiceSpeedKey, number> = {
  slow: 0.78,
  normal: 1,
  fast: 1.2
};

const localeMap: Record<string, string> = {
  de: "de-DE",
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  it: "it-IT",
  zh: "zh-CN"
};

class VoiceService {
  private settings: VoiceSettings = defaultVoiceSettings;
  private language = "en";
  private listening = false;
  private speaking = false;
  private availableVoices: Speech.Voice[] | null = null;

  getSettings() {
    return this.settings;
  }

  async loadSettings() {
    try {
      const saved = await AsyncStorage.getItem(settingsStorageKey);
      if (!saved) {
        return this.settings;
      }

      const parsed = JSON.parse(saved) as Partial<VoiceSettings>;
      this.settings = {
        ...defaultVoiceSettings,
        ...parsed,
        speed: isVoiceSpeedKey(parsed.speed) ? parsed.speed : defaultVoiceSettings.speed,
        voiceType: parsed.voiceType === "male" ? "male" : "female"
      };
    } catch {
      this.settings = defaultVoiceSettings;
    }

    return this.settings;
  }

  async updateSettings(patch: Partial<VoiceSettings>) {
    this.settings = {
      ...this.settings,
      ...patch,
      speed: isVoiceSpeedKey(patch.speed) ? patch.speed : this.settings.speed,
      voiceType: patch.voiceType === "male" || patch.voiceType === "female" ? patch.voiceType : this.settings.voiceType
    };
    await AsyncStorage.setItem(settingsStorageKey, JSON.stringify(this.settings));
    return this.settings;
  }

  setLanguage(language: string | undefined) {
    this.language = language?.split("-")[0] ?? "en";
  }

  getLocale() {
    return localeMap[this.language] ?? localeMap.en;
  }

  getSpeedRate() {
    return speedRates[this.settings.speed];
  }

  isListening() {
    return this.listening;
  }

  isSpeaking() {
    return this.speaking;
  }

  async startListening(callbacks: ListeningCallbacks = {}) {
    if (Platform.OS === "web") {
      throw new Error("Voice input is available in an iOS or Android development build.");
    }

    const nativeRecognizer = NativeModules.Voice ?? NativeModules.RCTVoice;
    if (!nativeRecognizer || typeof Voice?.isAvailable !== "function") {
      throw new Error("Voice input needs the latest Peefit device build. You can still type your question here.");
    }
    let available = false;
    try {
      available = Boolean(await Voice.isAvailable());
    } catch {
      throw new Error("Voice input is not installed in this Peefit build. Update or reinstall the latest device build, then try again.");
    }
    if (!available) {
      throw new Error("Speech recognition is not available on this device.");
    }

    await this.stopSpeaking();
    await this.stopListening();

    Voice.onSpeechStart = () => {
      this.listening = true;
      callbacks.onStart?.();
    };
    Voice.onSpeechPartialResults = (event: SpeechResultsEvent) => {
      const text = this.pickBestTranscript(event);
      if (text) {
        callbacks.onPartialResult?.(text);
      }
    };
    Voice.onSpeechResults = (event: SpeechResultsEvent) => {
      const text = this.pickBestTranscript(event);
      if (text) {
        callbacks.onResult?.(text);
      }
    };
    Voice.onSpeechError = (event: SpeechErrorEvent) => {
      this.listening = false;
      callbacks.onError?.(event.error?.message ?? "Voice input failed. Please try again.");
    };
    Voice.onSpeechEnd = () => {
      this.listening = false;
      callbacks.onEnd?.();
    };

    await Voice.start(this.getLocale());
  }

  async stopListening() {
    if (!this.listening) {
      return;
    }

    try {
      if (NativeModules.Voice || NativeModules.RCTVoice) await Voice.stop();
    } finally {
      this.listening = false;
      Voice?.removeAllListeners?.();
    }
  }

  async destroyListening() {
    try {
      if (NativeModules.Voice || NativeModules.RCTVoice) await Voice.destroy();
    } finally {
      this.listening = false;
      Voice?.removeAllListeners?.();
    }
  }

  async speak(text: string, callbacks: SpeakingCallbacks = {}) {
    if (!this.settings.enabled || !text.trim()) {
      return;
    }

    await this.stopListening();
    this.stopSpeaking();

    const cleanText = stripMarkdownForSpeech(text);
    const voice = await this.getPreferredVoice();
    this.speaking = true;

    Speech.speak(cleanText, {
      language: this.getLocale(),
      pitch: this.settings.voiceType === "male" ? 0.62 : 1.06,
      rate: this.getSpeedRate(),
      voice: voice?.identifier,
      onStart: () => {
        this.speaking = true;
        callbacks.onStart?.();
      },
      onDone: () => {
        this.speaking = false;
        callbacks.onDone?.();
      },
      onStopped: () => {
        this.speaking = false;
        callbacks.onStopped?.();
      },
      onError: (error) => {
        this.speaking = false;
        callbacks.onError?.(error instanceof Error ? error.message : "Could not play the voice response.");
      }
    });
  }

  stopSpeaking() {
    Speech.stop();
    this.speaking = false;
  }

  private async getPreferredVoice() {
    try {
      this.availableVoices ??= await Speech.getAvailableVoicesAsync();
      const locale = this.getLocale().toLowerCase();
      const language = locale.split("-")[0];
      const candidates = this.availableVoices.filter((voice) => {
        const voiceLanguage = voice.language.toLowerCase();
        return voiceLanguage === locale || voiceLanguage.split("-")[0] === language;
      });
      if (!candidates.length) return undefined;

      const wanted = voiceNamePatterns[this.settings.voiceType];
      const rejected = voiceNamePatterns[this.settings.voiceType === "male" ? "female" : "male"];
      const ranked = candidates.map((voice, index) => {
        const label = `${voice.name} ${voice.identifier}`;
        const positive = wanted.reduce((score, pattern) => score + (pattern.test(label) ? 10 : 0), 0);
        const negative = rejected.reduce((score, pattern) => score + (pattern.test(label) ? 20 : 0), 0);
        const networkBonus = /network|enhanced|premium/i.test(label) ? 2 : 0;
        return { voice, score: positive - negative + networkBonus + index / 1000 };
      }).sort((a, b) => b.score - a.score);
      return ranked[0]?.voice;
    } catch {
      return undefined;
    }
  }

  private pickBestTranscript(event: SpeechResultsEvent) {
    return event.value?.find((value) => value.trim().length > 0)?.trim() ?? "";
  }
}

const voiceNamePatterns: Record<VoiceType, RegExp[]> = {
  male: [/\bmale\b/i, /\bman\b/i, /#male|male[_-]/i, /aaron|alex|arthur|brian|charles|david|daniel|fred|george|guy|james|john|mark|matthew|michael|oliver|thomas/i, /en[-_]us[-_]x[-_](?:iom|tpc|tpt)/i],
  female: [/\bfemale\b/i, /\bwoman\b/i, /alice|ava|joanna|karen|samantha|susan|victoria|zira/i, /en[-_]us[-_]x[-_](?:sfg|tfc|tfn)/i]
};

function isVoiceSpeedKey(value: unknown): value is VoiceSpeedKey {
  return value === "slow" || value === "normal" || value === "fast";
}

export function stripMarkdownForSpeech(value: string) {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/[-*_]{3,}/g, " ")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export const voiceService = new VoiceService();
