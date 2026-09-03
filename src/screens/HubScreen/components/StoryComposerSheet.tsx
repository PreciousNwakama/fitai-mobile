import * as ImagePicker from "expo-image-picker";
import { ChevronDown, ChevronUp, ImagePlus, Play, Video, X } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, styles } from "../styles";
import { AudienceChip, AudiencePickerSheet } from "../../../components/privacy/AudiencePickerSheet";
import type { AudienceSelection } from "../../../data/privacy";

export type StoryDraft = { mediaType: "image" | "video"; uri: string; caption?: string; audience: AudienceSelection };

export function StoryComposerSheet({ visible, defaultAudience, onClose, onPost }: { visible: boolean; defaultAudience: AudienceSelection; onClose: () => void; onPost: (draft: StoryDraft) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [media, setMedia] = useState<{ type: "image" | "video"; uri: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState(defaultAudience);
  const [pickerOpen, setPickerOpen] = useState(false);
  const emojis = ["💪", "🔥", "🥗", "🏃", "✨", "🙌"];

  const close = () => { setMedia(null); setCaption(""); setExpanded(false); setAudience(defaultAudience); onClose(); };
  const pickMedia = async (camera: boolean) => {
    const result = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.85 });
    if (!result.canceled && result.assets[0]) setMedia({ type: result.assets[0].type === "video" ? "video" : "image", uri: result.assets[0].uri });
  };
  const submit = () => {
    if (!media) { Alert.alert("Add a photo or video", "Choose a moment to share before posting your story."); return; }
    onPost({ mediaType: media.type, uri: media.uri, caption: caption.trim() || undefined, audience });
    close();
  };

  return <Modal transparent visible={visible} animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}>
      <Pressable style={{ flex: 1 }} onPress={close} />
      <View style={[styles.sheet, styles.storySheet, expanded && styles.storySheetExpanded]}>
        <View style={styles.grabber} />
        <View style={styles.row}><View style={{ flex: 1 }} /><Pressable accessibilityRole="button" accessibilityLabel={expanded ? "Collapse story composer" : "Expand story composer"} onPress={() => setExpanded((value) => !value)} style={styles.sheetExpand}>{expanded ? <ChevronDown color={colors.primary} size={21} strokeWidth={2.6} /> : <ChevronUp color={colors.primary} size={21} strokeWidth={2.6} />}</Pressable><Pressable accessibilityRole="button" accessibilityLabel="Close story composer" onPress={close} style={styles.iconButton}><X color={colors.text} size={20} /></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.storySheetContent}>
          <Text style={styles.sheetTitle}>Add to your story</Text>
          <Text style={styles.sheetText}>Share a moment with the FitAI community. Stories disappear after 24 hours.</Text>
          <View style={styles.storyComposerPreview}>{media?.type === "image" ? <Image source={{ uri: media.uri }} style={styles.storyComposerImage} resizeMode="cover" /> : media?.type === "video" ? <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.storyComposerImage}><View style={styles.storyVideoPlaceholder}><Play color="#fff" size={26} fill="#fff" /><Text style={styles.storyVideoText}>Video ready to share</Text></View></LinearGradient> : <><ImagePlus color={colors.primary} size={31} /><Text style={styles.storyPreviewText}>Choose a photo or video</Text></>}</View>
          <View style={styles.storyPickerRow}><Pressable onPress={() => void pickMedia(true)} style={({ pressed }) => [styles.storyPicker, pressed && styles.pressed]}><ImagePlus color={colors.primary} size={19} /><Text style={styles.storyPickerText}>Take photo</Text></Pressable><Pressable onPress={() => void pickMedia(false)} style={({ pressed }) => [styles.storyPicker, pressed && styles.pressed]}><Video color={colors.secondary} size={19} /><Text style={[styles.storyPickerText, { color: colors.secondary }]}>Gallery / video</Text></Pressable></View>
          <Text style={styles.sheetFieldLabel}>Caption (optional)</Text>
          <TextInput value={caption} onChangeText={setCaption} multiline placeholder="Add a thought..." placeholderTextColor="#948D9D" style={[styles.input, styles.storyCaptionInput]} />
          <View style={styles.storyEmojiRow}><Text style={styles.sheetFieldLabel}>Add feeling</Text>{emojis.map((emoji) => <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`Add ${emoji}`} onPress={() => setCaption((value) => `${value}${value ? " " : ""}${emoji}`)} style={({ pressed }) => [styles.storyEmoji, pressed && styles.pressed]}><Text style={{ fontSize: 17 }}>{emoji}</Text></Pressable>)}</View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 13 }}><Text style={styles.sheetFieldLabel}>Who can see this?</Text><AudienceChip value={audience} onPress={() => setPickerOpen(true)} /></View>
          <Pressable onPress={submit} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}><Text style={styles.primaryButtonText}>Post story</Text></Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
    <AudiencePickerSheet visible={pickerOpen} value={audience} defaultValue={defaultAudience} onClose={() => setPickerOpen(false)} onChange={setAudience} />
  </Modal>;
}
