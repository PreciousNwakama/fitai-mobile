import { Platform } from "react-native";

declare const require: (moduleName: string) => unknown;

type SoundKey = "tap" | "success" | "error" | "open";

type SoundConstructor = new (
  filename: string,
  basePath: string | undefined,
  callback?: (error?: unknown) => void
) => SoundInstance;

type SoundInstance = {
  play: (callback?: (success: boolean) => void) => void;
  setVolume?: (volume: number) => void;
  stop?: () => void;
  release?: () => void;
};

const registeredSounds = new Map<SoundKey, SoundInstance>();

export const SoundService = {
  register(key: SoundKey, filename: string, volume = 0.35) {
    if (Platform.OS === "web") {
      return;
    }

    const Sound = getSoundConstructor();
    if (!Sound) {
      return;
    }

    const sound = new Sound(filename, undefined, (error) => {
      if (error) {
        registeredSounds.delete(key);
      }
    });
    sound.setVolume?.(volume);
    registeredSounds.set(key, sound);
  },
  play(key: SoundKey = "tap") {
    const sound = registeredSounds.get(key);
    if (!sound) {
      return;
    }

    sound.stop?.();
    sound.play(() => undefined);
  },
  releaseAll() {
    registeredSounds.forEach((sound) => sound.release?.());
    registeredSounds.clear();
  }
};

function getSoundConstructor() {
  try {
    const module = require("react-native-sound") as { default?: SoundConstructor };
    return module.default ?? (module as unknown as SoundConstructor);
  } catch {
    return undefined;
  }
}
