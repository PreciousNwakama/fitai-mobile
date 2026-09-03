import * as ImagePicker from "expo-image-picker";
import { ChevronDown, ChevronUp, ImagePlus, Play, Video, X } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, styles } from "../styles";

type ComposerType = "reel" | "highlight";

export function HubMediaComposerSheet({ type, onClose }: { type: ComposerType | null; onClose: () => void }) {
  const [expanded, setExpanded] = useState(true);
  const [media, setMedia] = useState<{ type: "image" | "video"; uri: string } | null>(null);
  const title = type === "reel" ? "Create a reel" : "Create a highlight";

  const close = () => { setMedia(null); setExpanded(true); onClose(); };
  const chooseMedia = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow photo access to choose media for your post.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.85 });
    if (!result.canceled && result.assets[0]) setMedia({ type: result.assets[0].type === "video" ? "video" : "image", uri: result.assets[0].uri });
  };

  return <Modal visible={Boolean(type)} transparent animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Pressable style={{ flex: 1 }} onPress={close} />
      <View style={[styles.sheet, styles.storySheet, expanded && styles.storySheetExpanded]}>
        <View style={styles.grabber} />
        <View style={styles.row}><View style={{ flex: 1 }} /><Pressable accessibilityRole="button" accessibilityLabel={expanded ? "Collapse media composer" : "Expand media composer"} onPress={() => setExpanded((value) => !value)} style={styles.sheetExpand}>{expanded ? <ChevronDown color={colors.primary} size={21} strokeWidth={2.6} /> : <ChevronUp color={colors.primary} size={21} strokeWidth={2.6} />}</Pressable><Pressable accessibilityRole="button" accessibilityLabel="Close media composer" onPress={close} style={styles.iconButton}><X color={colors.text} size={20} /></Pressable></View>
        {expanded ? <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.storySheetContent}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <Text style={styles.sheetText}>Choose media and share it with your FitAI community.</Text>
          <View style={styles.storyComposerPreview}>{media?.type === "image" ? <Image source={{ uri: media.uri }} style={styles.storyComposerImage} resizeMode="cover" /> : media?.type === "video" ? <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.storyComposerImage}><View style={styles.storyVideoPlaceholder}><Play color="#fff" size={26} fill="#fff" /><Text style={styles.storyVideoText}>Video ready to share</Text></View></LinearGradient> : <><ImagePlus color={colors.primary} size={31} /><Text style={styles.storyPreviewText}>Choose a photo or video</Text></>}</View>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose media" onPress={() => void chooseMedia()} style={({ pressed }) => [styles.primaryButton, { flexDirection: "row", gap: 8 }, pressed && styles.pressed]}><ImagePlus color="#fff" size={18} /><Text style={styles.primaryButtonText}>{media ? "Change media" : "Choose media"}</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Publish ${type}`} disabled={!media} onPress={() => { if (!media) return; Alert.alert("Ready to share", `${title} will be published when community services are connected.`); close(); }} style={({ pressed }) => [styles.primaryButton, { backgroundColor: media ? colors.secondary : "#D5CEDB" }, pressed && media && styles.pressed]}><Text style={styles.primaryButtonText}>Continue</Text></Pressable>
        </ScrollView> : <Text style={styles.mediaCollapsedText}>{media ? "Media selected" : "Choose media to get started"}</Text>}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
