import { Image } from "expo-image";
import { createVideoPlayer, type VideoThumbnail } from "expo-video";
import { Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

const cache = new Map<string, VideoThumbnail>();
const pending = new Map<string, Promise<VideoThumbnail | null>>();
let thumbnailQueue = Promise.resolve();

function loadThumbnail(uri: string) {
  if (!uri) return Promise.resolve(null);
  const cached = cache.get(uri);
  if (cached) return Promise.resolve(cached);
  const existing = pending.get(uri);
  if (existing) return existing;
  const task = new Promise<VideoThumbnail | null>((resolve) => {
    thumbnailQueue = thumbnailQueue.catch(() => undefined).then(async () => {
      let player: ReturnType<typeof createVideoPlayer> | undefined;
      try {
        player = createVideoPlayer(uri);
        const [thumbnail] = await player.generateThumbnailsAsync(0.25, { maxWidth: 720 });
        if (thumbnail) { cache.set(uri, thumbnail); if (cache.size > 32) cache.delete(cache.keys().next().value!); }
        resolve(thumbnail ?? null);
      } catch {
        resolve(null);
      } finally {
        try { player?.release(); } catch { /* A released native preview must not block subsequent videos. */ }
        pending.delete(uri);
      }
    });
  });
  pending.set(uri, task);
  return task;
}

export function VideoThumbnailPreview({ uri, style, label }: { uri: string; style?: StyleProp<ViewStyle>; label?: string }) {
  const [thumbnail, setThumbnail] = useState<VideoThumbnail | null>(() => cache.get(uri) ?? null);
  useEffect(() => {
    let active = true;
    setThumbnail(cache.get(uri) ?? null);
    void loadThumbnail(uri).then((next) => { if (active) setThumbnail(next); });
    return () => { active = false; };
  }, [uri]);
  return <View style={[styles.root, style]}>{thumbnail ? <Image source={thumbnail} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}<View style={styles.play}><Play color="#FFFFFF" fill="#FFFFFF" size={22} /></View>{label ? <Text style={styles.label}>{label}</Text> : null}</View>;
}

const styles = StyleSheet.create({
  root: { overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#28184A" },
  play: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.48)" },
  label: { marginTop: 8, color: "#FFFFFF", fontSize: 12, fontWeight: "800" }
});
