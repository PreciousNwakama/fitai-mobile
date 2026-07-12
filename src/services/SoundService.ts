import { Audio } from "expo-av";
import { Platform } from "react-native";

type SoundKey = "tap" | "success" | "error" | "open";

type ExpoSoundSource = Parameters<typeof Audio.Sound.createAsync>[0];

const webToneMap: Record<SoundKey, { frequency: number; duration: number }> = {
  tap: { frequency: 520, duration: 0.045 },
  open: { frequency: 640, duration: 0.08 },
  success: { frequency: 760, duration: 0.14 },
  error: { frequency: 220, duration: 0.12 }
};

const registeredSounds = new Map<SoundKey, Audio.Sound>();

export const SoundService = {
  async register(key: SoundKey, source: ExpoSoundSource | string, volume = 0.35) {
    const normalizedSource = typeof source === "string" ? { uri: source } : source;

    try {
      const existing = registeredSounds.get(key);
      await existing?.unloadAsync();
      const { sound } = await Audio.Sound.createAsync(normalizedSource, { volume });
      registeredSounds.set(key, sound);
    } catch {
      registeredSounds.delete(key);
    }
  },
  play(key: SoundKey = "tap") {
    if (Platform.OS === "web") {
      playWebTone(key);
      return;
    }

    const sound = registeredSounds.get(key);
    void sound?.replayAsync().catch(() => undefined);
  },
  releaseAll() {
    registeredSounds.forEach((sound) => {
      void sound.unloadAsync().catch(() => undefined);
    });
    registeredSounds.clear();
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
