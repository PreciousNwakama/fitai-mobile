import { DrawerResizeButton, DrawerCloseButton } from "../../../components/DrawerControls";
import * as ImagePicker from "expo-image-picker";
import { ImagePlus, Play, Video } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, styles } from "../styles";
import { AudienceChip, AudiencePickerSheet } from "../../../components/privacy/AudiencePickerSheet";
import type { AudienceSelection } from "../../../data/privacy";

export type StoryDraft = { mediaType: "image" | "video"; uri: string; caption?: string; audience: AudienceSelection; fileSize?: number; durationMs?: number; mimeType?: string };

export function StoryComposerSheet({ visible, defaultAudience, onClose, onPost }: { visible: boolean; defaultAudience: AudienceSelection; onClose: () => void; onPost: (draft: StoryDraft, onProgress: (progress: number) => void) => Promise<void> }) {
  const [expanded, setExpanded] = useState(false);
  const [media, setMedia] = useState<{ type: "image" | "video"; uri: string; fileSize?: number; durationMs?: number; mimeType?: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState(defaultAudience);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [progress, setProgress] = useState(0);
  const emojis = ["💪", "🔥", "🥗", "🏃", "✨", "🙌"];

  const close = () => { setMedia(null); setCaption(""); setExpanded(false); setAudience(defaultAudience); onClose(); };
  const pickMedia = async (camera: boolean) => {
    const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert("Permission needed", camera ? "Allow camera access to capture a story." : "Allow photo access to choose story media."); return; }
    const result = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], quality: 0.85, videoMaxDuration: 60 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.85 });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const type = asset.type === "video" ? "video" : "image";
      if (type === "video" && (asset.duration ?? 0) > 60_000) { Alert.alert("Video is too long", "Choose a story video that is 60 seconds or shorter."); return; }
      if ((asset.fileSize ?? 0) > 100 * 1024 * 1024) { Alert.alert("Video is too large", "Story files must be 100 MB or smaller."); return; }
      if (type === "video" && asset.mimeType && !["video/mp4", "video/quicktime"].includes(asset.mimeType)) { Alert.alert("Unsupported video", "Choose an MP4 or QuickTime video."); return; }
      setMedia({ type, uri: asset.uri, fileSize: asset.fileSize, durationMs: asset.duration ?? undefined, mimeType: asset.mimeType });
    }
  };
  const submit = async () => {
    if (!media) { Alert.alert("Add a photo or video", "Choose a moment to share before posting your story."); return; }
    if (posting) return;
    setPosting(true); setProgress(0.05);
    try {
      await onPost({ mediaType: media.type, uri: media.uri, caption: caption.trim() || undefined, audience, fileSize: media.fileSize, durationMs: media.durationMs, mimeType: media.mimeType }, setProgress);
      close();
    } catch (reason) {
      Alert.alert("Story not posted", reason instanceof Error ? reason.message : "Check your connection and try again.");
    } finally { setPosting(false); setProgress(0); }
  };

  return <Modal transparent visible={visible} animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}>
      <Pressable style={{ flex: 1 }} onPress={close} />
      <View style={[styles.sheet, styles.storySheet, expanded && styles.storySheetExpanded]}>
        <View style={styles.grabber} />
        <View style={styles.row}><View style={{ flex: 1 }} /><DrawerResizeButton expanded={expanded} accessibilityLabel={expanded ? "Collapse story composer" : "Expand story composer"} onPress={() => setExpanded((value) => !value)} style={styles.sheetExpand} /><DrawerCloseButton accessibilityLabel="Close story composer" onPress={close} style={styles.iconButton} /></View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.storySheetContent}>
          <Text style={styles.sheetTitle}>Add to your story</Text>
          <Text style={styles.sheetText}>Share a moment with the Peefit community. Stories disappear after 24 hours.</Text>
          <View style={styles.storyComposerPreview}>{media?.type === "image" ? <Image source={{ uri: media.uri }} style={styles.storyComposerImage} resizeMode="cover" /> : media?.type === "video" ? <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.storyComposerImage}><View style={styles.storyVideoPlaceholder}><Play color="#fff" size={26} fill="#fff" /><Text style={styles.storyVideoText}>Video ready to share</Text></View></LinearGradient> : <><ImagePlus color={colors.primary} size={31} /><Text style={styles.storyPreviewText}>Choose a photo or video</Text></>}</View>
          <View style={styles.storyPickerRow}><Pressable onPress={() => void pickMedia(true)} style={({ pressed }) => [styles.storyPicker, pressed && styles.pressed]}><ImagePlus color={colors.primary} size={19} /><Text style={styles.storyPickerText}>Take photo</Text></Pressable><Pressable onPress={() => void pickMedia(false)} style={({ pressed }) => [styles.storyPicker, pressed && styles.pressed]}><Video color={colors.secondary} size={19} /><Text style={[styles.storyPickerText, { color: colors.secondary }]}>Gallery / video</Text></Pressable></View>
          <Text style={styles.sheetFieldLabel}>Caption (optional)</Text>
          <TextInput value={caption} onChangeText={setCaption} multiline placeholder="Add a thought..." placeholderTextColor="#948D9D" style={[styles.input, styles.storyCaptionInput]} />
          <View style={styles.storyEmojiRow}><Text style={styles.sheetFieldLabel}>Add feeling</Text>{emojis.map((emoji) => <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`Add ${emoji}`} onPress={() => setCaption((value) => `${value}${value ? " " : ""}${emoji}`)} style={({ pressed }) => [styles.storyEmoji, pressed && styles.pressed]}><Text style={{ fontSize: 17 }}>{emoji}</Text></Pressable>)}</View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 13 }}><Text style={styles.sheetFieldLabel}>Who can see this?</Text><AudienceChip value={audience} onPress={() => setPickerOpen(true)} /></View>
          {posting ? <View style={{ marginTop: 14 }}><View style={{ height: 6, borderRadius: 3, backgroundColor: "#E3D8F7", overflow: "hidden" }}><View style={{ height: "100%", width: `${Math.max(5, Math.round(progress * 100))}%`, backgroundColor: colors.primary }} /></View><Text style={[styles.sheetText, { marginTop: 7 }]}>Uploading story… {Math.round(progress * 100)}%</Text></View> : null}
          <Pressable disabled={posting} onPress={() => void submit()} style={({ pressed }) => [styles.primaryButton, (pressed || posting) && styles.pressed]}>{posting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Post story</Text>}</Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
    <AudiencePickerSheet visible={pickerOpen} value={audience} defaultValue={defaultAudience} onClose={() => setPickerOpen(false)} onChange={setAudience} />
  </Modal>;
}
