import { DrawerResizeButton, DrawerCloseButton } from "../../../components/DrawerControls";
import * as ImagePicker from "expo-image-picker";
import { ImagePlus, Play, Video } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../../data/auth";
import { beginStoryBatchDraft, loadStoryBatchDraft, updateStoryBatchDraft, type StoryBatchDraft, type StoryBatchOptions } from "../../../services/StoryBatchService";
import { chatT } from "../../../utils/chatLocalization";
import { postPublicationErrorMessage } from "../../../utils/postPublicationError";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, styles } from "../styles";
import { AudienceChip, AudiencePickerSheet } from "../../../components/privacy/AudiencePickerSheet";
import type { AudienceSelection } from "../../../data/privacy";

export type StoryDraft = { batchId: string; signal?: AbortSignal; onStage?: StoryBatchOptions["onStage"]; mediaType: "image" | "video"; uri: string; caption?: string; audience: AudienceSelection; fileSize?: number; durationMs?: number; mimeType?: string };

export function StoryComposerSheet({ visible, defaultAudience, onClose, onPost }: { visible: boolean; defaultAudience: AudienceSelection; onClose: () => void; onPost: (draft: StoryDraft, onProgress: (progress: number) => void) => Promise<void> }) {
  const insets=useSafeAreaInsets();
  const { t } = useTranslation();
  const { user } = useAuth();
  const controller = useRef<AbortController | null>(null), epoch = useRef(0), postLock = useRef(false), pickerLock = useRef(false);
  const publishing=useRef(false);
  const [selecting, setSelecting] = useState(false);
  const [stage, setStage] = useState<"preparing" | "uploading" | "publishing">("preparing");
  const [draft, setDraft] = useState<StoryBatchDraft | null>(null);
  const media = draft ? { type: draft.mediaType, uri: draft.uri } : null;
  const [expanded, setExpanded] = useState(false);
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState(defaultAudience);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [progress, setProgress] = useState(0);

  const fail = (reason: unknown) => {
    const code = (reason as {code?:unknown})?.code;
    const diagnostic=(reason as {diagnostic?:unknown})?.diagnostic;
    const reference=typeof diagnostic==="string" && /^MEDIA_EXPORT_[0-9]{1,6}$/.test(diagnostic)?` (${diagnostic})`:"";
    Alert.alert(chatT("storyPublishTitle"), typeof code === "string" && code.startsWith("MEDIA_") && code !== "MEDIA_UPLOAD_TIMEOUT" ? postPublicationErrorMessage(reason)+reference : chatT("storyPublishRetry"));
  };
  useEffect(() => {
    const ticket = ++epoch.current;
    if (visible && user?.id) {
      pickerLock.current = true; setSelecting(true);
      setDraft(null); setCaption(""); setAudience(defaultAudience);
      void loadStoryBatchDraft(user.id).then(saved => { if (ticket === epoch.current && saved) { setDraft(saved); setCaption(saved.caption); setAudience(saved.audience); } }).catch(reason => { if (ticket === epoch.current) fail(reason); }).finally(() => { if (ticket === epoch.current) { pickerLock.current = false; setSelecting(false); } });
    }
    return () => { epoch.current++; };
  }, [visible, user?.id]);
  useEffect(() => () => controller.current?.abort(), []);
  const close = async () => {
    if (publishing.current || pickerLock.current) return;
    controller.current?.abort();setPickerOpen(false);
    try { if (draft && user?.id) await updateStoryBatchDraft(user.id, draft.id, caption, audience); }
    catch (reason) { fail(reason); return; }
    epoch.current++; setExpanded(false); onClose();
  };
  const pickMedia = async (camera: boolean) => {
    if (!user?.id || postLock.current || pickerLock.current) return;
    pickerLock.current = true; setSelecting(true); const ticket = epoch.current;
    try {
      const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { Alert.alert(chatT("permission"), chatT(camera ? "cameraPermissionBody" : "libraryPermissionBody")); return; }
      const result = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], quality: .85 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: .85 });
      if (!result.canceled && result.assets[0] && ticket === epoch.current) {
        const asset = result.assets[0];
        const saved = await beginStoryBatchDraft(user.id, { uri: asset.uri, mediaType: asset.type === "video" ? "video" : "image", caption, audience });
        if (ticket === epoch.current) setDraft(saved);
      }
    } catch (reason) { if (ticket === epoch.current) fail(reason); }
    finally { if (ticket === epoch.current) { pickerLock.current = false; setSelecting(false); } }
  };
  const submit = async () => {
    if (!draft || postLock.current || pickerLock.current) return;
    postLock.current = true; setPosting(true); setProgress(0); setStage("preparing"); controller.current = new AbortController();
    try {
      await onPost({ batchId: draft.id, mediaType: draft.mediaType, uri: draft.uri, caption: caption.trim() || undefined, audience, signal: controller.current.signal, onStage: next=>{publishing.current=next==="publishing";setStage(next);} }, setProgress);
      setDraft(null); setCaption(""); setAudience(defaultAudience); setExpanded(false); onClose();
    } catch (reason) { if((reason as {code?:string})?.code!=="MEDIA_CANCELLED")fail(reason); }
    finally { publishing.current=false;postLock.current = false; setPosting(false); setProgress(0); controller.current = null; }
  };

  return <Modal transparent visible={visible} animationType="slide" onRequestClose={() => void close()}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
      <Pressable style={{ flex: 1 }} onPress={() => void close()} />
      <View style={[styles.sheet, styles.storySheet, expanded && styles.storySheetExpanded,{paddingBottom:Math.max(30,insets.bottom+20)}]}>
        <View style={styles.grabber} />
        <View style={styles.row}><View style={{ flex: 1 }} /><DrawerResizeButton expanded={expanded} accessibilityLabel={expanded ? "Collapse story composer" : "Expand story composer"} onPress={() => setExpanded((value) => !value)} style={styles.sheetExpand} /><DrawerCloseButton accessibilityLabel="Close story composer" onPress={close} style={styles.iconButton} /></View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.storySheetContent}>
          <Text style={styles.sheetTitle}>Add to your story</Text>
          <Text style={styles.sheetText}>Share a moment with the Peefit community. Stories disappear after 24 hours.</Text>
          <View style={styles.storyComposerPreview}>{media?.type === "image" ? <Image source={{ uri: media.uri }} style={styles.storyComposerImage} resizeMode="cover" /> : media?.type === "video" ? <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.storyComposerImage}><View style={styles.storyVideoPlaceholder}><Play color="#fff" size={26} fill="#fff" /><Text style={styles.storyVideoText}>Video ready to share</Text></View></LinearGradient> : <><ImagePlus color={colors.primary} size={31} /><Text style={styles.storyPreviewText}>Choose a photo or video</Text></>}</View>
          {selecting ? <ActivityIndicator accessibilityLabel={chatT("loading")} color={colors.primary} /> : null}
          <View style={styles.storyPickerRow}><Pressable disabled={posting || selecting} onPress={() => void pickMedia(true)} style={({ pressed }) => [styles.storyPicker, pressed && styles.pressed]}><ImagePlus color={colors.primary} size={19} /><Text style={styles.storyPickerText}>Take photo</Text></Pressable><Pressable disabled={posting || selecting} onPress={() => void pickMedia(false)} style={({ pressed }) => [styles.storyPicker, pressed && styles.pressed]}><Video color={colors.secondary} size={19} /><Text style={[styles.storyPickerText, { color: colors.secondary }]}>Gallery / video</Text></Pressable></View>
          <Text style={styles.sheetFieldLabel}>Caption (optional)</Text>
          <TextInput editable={!posting && !selecting} value={caption} onChangeText={setCaption} multiline placeholder="Add a thought..." placeholderTextColor="#948D9D" style={[styles.input, styles.storyCaptionInput]} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 13 }}><Text style={styles.sheetFieldLabel}>Who can see this?</Text><AudienceChip value={audience} onPress={() => { if (!posting && !selecting) setPickerOpen(true); }} /></View>
          {posting ? <View style={{ marginTop: 14 }}><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(progress * 100)}} style={{ height: 6, borderRadius: 3, backgroundColor: "#E3D8F7", overflow: "hidden" }}><View style={{ height: "100%", width: `${Math.max(0, Math.min(100, Math.round(progress * 100)))}%`, backgroundColor: colors.primary }} /></View><Text accessibilityLiveRegion="polite" style={[styles.sheetText, { marginTop: 7 }]}>{stage === "preparing" ? chatT("storyPreparing") : stage === "publishing" ? t("common.saving") : chatT("postUploading")} {Math.round(progress * 100)}%</Text></View> : null}
          {posting && stage !== "publishing" ? <Pressable accessibilityRole="button" onPress={() => controller.current?.abort()} style={{minHeight:44,justifyContent:"center"}}><Text style={styles.moreText}>{chatT("cancel")}</Text></Pressable> : null}
          <Pressable accessibilityRole="button" disabled={posting || selecting || !draft} onPress={() => void submit()} style={({ pressed }) => [styles.primaryButton, (pressed || posting) && styles.pressed]}>{posting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Post story</Text>}</Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
    <AudiencePickerSheet visible={pickerOpen} value={audience} defaultValue={defaultAudience} onClose={() => setPickerOpen(false)} onChange={setAudience} />
  </Modal>;
}
