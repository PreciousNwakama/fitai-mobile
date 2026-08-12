import { Platform } from "react-native";

type SoundKey = "tap" | "success" | "error" | "open";

type SoundSource = number | string | Record<string, unknown>;

const webToneMap: Record<SoundKey, { frequency: number; duration: number }> = {
  tap: { frequency: 520, duration: 0.045 },
  open: { frequency: 640, duration: 0.08 },
  success: { frequency: 760, duration: 0.14 },
  error: { frequency: 220, duration: 0.12 }
};

export const SoundService = {
  async register(_key: SoundKey, _source: SoundSource, _volume = 0.35) {
    // Native sound effects are intentionally disabled until a stable audio module is added.
  },
  play(key: SoundKey = "tap") {
    if (Platform.OS === "web") {
      playWebTone(key);
    }
  },
  releaseAll() {
    // No registered native sounds to release.
  }
};

function playWebTone(key: SoundKey) {
  try {
    const contextConstructor = getAudioContextConstructor();
    if (!contextConstructor) {
      return;
    }

    const audioContext = new contextConstructor();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const tone = webToneMap[key];

    oscillator.type = "sine";
    oscillator.frequency.value = tone.frequency;
    gain.gain.value = 0.035;
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + tone.duration);
  } catch {
    // Sound effects are non-critical polish.
  }
}

function getAudioContextConstructor() {
  const maybeWindow = globalThis as typeof globalThis & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };

  return maybeWindow.AudioContext ?? maybeWindow.webkitAudioContext;
}
