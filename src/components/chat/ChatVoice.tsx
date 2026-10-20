import { requireOptionalNativeModule } from "expo";
import { Pressable, Text } from "react-native";
import { useTranslation } from "react-i18next";
import type { VoiceClip } from "../../data/voiceRecording";
import { chatT } from "../../utils/chatLocalization";
import { chatRelease } from "../../config/chatRelease";

export type VoiceComposerProps = { enabled: boolean; compact?: boolean; onActiveChange?(active: boolean): void; onSend(clip: VoiceClip): Promise<void> };
export type VoicePlayerProps = { uri: string; mine?: boolean };
const available = Boolean(requireOptionalNativeModule("ExpoAudio"));
// Delay importing the native audio package until its module is present in the
// installed client. Old Dev Clients remain usable while awaiting build approval.
const native: typeof import("./NativeChatVoice") | undefined = available ? require("./NativeChatVoice") : undefined;
export function ChatVoiceComposer(props: VoiceComposerProps) {
  useTranslation();
  if (!chatRelease.voiceRecording) return null;
  return native ? <native.NativeVoiceComposer {...props}/> : <Text accessibilityLiveRegion="polite" style={{color:"#64748B",padding:8}}>{chatT("voiceUnavailable")}</Text>;
}
export function ChatVoicePlayer(props: VoicePlayerProps) {
  useTranslation();
  return native ? <native.NativeVoicePlayer {...props}/> : <Pressable accessibilityRole="button" accessibilityLabel={chatT("voiceUnavailable")} accessibilityState={{disabled:true}} disabled style={{minHeight:48,justifyContent:"center"}}><Text style={{color:props.mine?"#FFFFFF":"#64748B"}}>{chatT("voiceUnavailable")}</Text></Pressable>;
}
