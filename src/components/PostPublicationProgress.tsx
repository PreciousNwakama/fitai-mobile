import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { chatT } from "../utils/chatLocalization";

export function usePostPublicationProgress() {
  const controller = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<{ preparing: boolean; progress: number } | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function start() {
    controller.current = new AbortController();
    setStatus({ preparing: false, progress: 0 });
    return {
      preparationSignal: controller.current.signal,
      onPreparationProgress: (progress: number) => setStatus({ preparing: true, progress }),
      onMediaProgress: (done: number, total: number) => setStatus({ preparing: false, progress: total ? done / total : 0 })
    };
  }
  function finish() { controller.current = null; setStatus(null); }
  return { status, start, finish, cancel: () => controller.current?.abort() };
}

export function PostPublicationProgress({ status, cancel }: Pick<ReturnType<typeof usePostPublicationProgress>, "status" | "cancel">) {
  if (!status) return null;
  const percent = Math.round(Math.max(0, Math.min(1, status.progress)) * 100);
  return <View style={{ gap: 8, marginVertical: 12 }}>
    <Text accessibilityLiveRegion="polite" style={{ color: "#7855AA" }}>{chatT(status.preparing ? "postPreparingVideo" : "postUploading")}</Text>
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height: 6, backgroundColor: "#E6DDF1", borderRadius: 3, overflow: "hidden" }}>
      <View style={{ height: 6, width: `${percent}%`, backgroundColor: "#7035D6" }} />
    </View>
    {status.preparing ? <Pressable accessibilityRole="button" onPress={cancel} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: "#7855AA" }}>{chatT("cancel")}</Text></Pressable> : null}
  </View>;
}
