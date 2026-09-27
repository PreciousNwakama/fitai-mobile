import * as ImagePicker from "expo-image-picker";
import { Crown, ImagePlus, Radio } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, Switch, Text, TextInput, View } from "react-native";
import { DrawerCloseButton } from "../../../components/DrawerControls";
import { colors, styles } from "../styles";

export type LiveSessionDraft = { title: string; description?: string; posterUri?: string; isPremium?: boolean };

export function LiveSessionComposerSheet({ visible, onClose, onStart }: { visible: boolean; onClose: () => void; onStart: (draft: LiveSessionDraft) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [posterUri, setPosterUri] = useState<string>();
  const [isPremium, setIsPremium] = useState(false);
  const [starting, setStarting] = useState(false);
  const close = () => { if (!starting) { setTitle(""); setDescription(""); setPosterUri(undefined); setIsPremium(false); onClose(); } };
  const pickPoster = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert("Photo access needed", "Allow photo access to choose a live-session poster."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [16, 9], quality: 0.82 });
    if (!result.canceled && result.assets[0]?.uri) setPosterUri(result.assets[0].uri);
  };
  const submit = async () => {
    if (!title.trim()) { Alert.alert("Add a session title", "Tell members what your live session is about."); return; }
    setStarting(true);
    try {
      await onStart({ title: title.trim(), description: description.trim() || undefined, posterUri, isPremium });
      setTitle(""); setDescription(""); setPosterUri(undefined); setIsPremium(false); onClose();
    }
    catch { /* The parent displays the provider or permission error. */ }
    finally { setStarting(false); }
  };
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={close}><KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"}><Pressable style={{ flex: 1 }} onPress={close} /><View style={styles.sheet}><View style={styles.grabber} /><View style={styles.row}><View style={{ flex: 1 }}><Text style={styles.sheetTitle}>Start a live session</Text><Text style={styles.sheetText}>Set up the broadcast before your camera and microphone connect.</Text></View><DrawerCloseButton accessibilityLabel="Close live session setup" onPress={close} style={styles.iconButton} /></View><Pressable onPress={() => void pickPoster()} style={[styles.storyComposerPreview, { marginTop: 16, height: 150 }]}>{posterUri ? <Image source={{ uri: posterUri }} style={styles.storyComposerImage} resizeMode="cover" /> : <><ImagePlus color={colors.primary} size={29} /><Text style={styles.storyPreviewText}>Choose a 16:9 poster</Text></>}</Pressable><Text style={styles.sheetFieldLabel}>Session title</Text><TextInput value={title} onChangeText={setTitle} maxLength={90} placeholder="Morning mobility flow" placeholderTextColor="#948D9D" style={styles.input} /><Text style={styles.sheetFieldLabel}>Description (optional)</Text><TextInput value={description} onChangeText={setDescription} maxLength={240} multiline placeholder="Tell members what to expect" placeholderTextColor="#948D9D" style={[styles.input, { minHeight: 82, textAlignVertical: "top" }]} /><View style={[styles.row, { marginTop: 16, padding: 13, borderRadius: 16, backgroundColor: "#F1EAFF" }]}><Crown color={colors.primary} size={21} /><View style={{ flex: 1 }}><Text style={styles.sheetFieldLabel}>Premium live session</Text><Text style={styles.sheetText}>Only active Peefit Premium members can join.</Text></View><Switch value={isPremium} onValueChange={setIsPremium} /></View><Pressable disabled={starting} onPress={() => void submit()} style={({ pressed }) => [styles.primaryButton, (pressed || starting) && styles.pressed]}>{starting ? <ActivityIndicator color="#fff" /> : <><Radio color="#fff" size={19} /><Text style={styles.primaryButtonText}>Start broadcast</Text></>}</Pressable></View></KeyboardAvoidingView></Modal>;
}
