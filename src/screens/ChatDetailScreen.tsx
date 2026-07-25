import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { Camera, ChevronLeft, MoreHorizontal, Paperclip, Phone, Send, Video } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type ChatMessage = {
  id: string;
  sender: "me" | "them";
  text: string;
  timestamp: string;
};

const profileLookup: Record<string, { name: string; role: string; avatar: string }> = {
  "sarah-fit": {
    name: "Sarah Miller",
    role: "HIIT Coach",
    avatar: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=320&q=80"
  },
  "david-strength": {
    name: "David Chen",
    role: "Strength Trainer",
    avatar: "https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?auto=format&fit=crop&w=320&q=80"
  },
  "elena-flow": {
    name: "Elena Rodriguez",
    role: "Mobility Coach",
    avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=80"
  }
};

function getStarterMessages(t: ReturnType<typeof useTranslation>["t"]): ChatMessage[] {
  return [
    { id: "1", sender: "them", text: t("newFeatures.chatDetail.starter.one"), timestamp: "9:42 AM" },
    { id: "2", sender: "me", text: t("newFeatures.chatDetail.starter.two"), timestamp: "9:43 AM" },
    { id: "3", sender: "them", text: t("newFeatures.chatDetail.starter.three"), timestamp: "9:44 AM" }
  ];
}

function getRecipientRole(t: ReturnType<typeof useTranslation>["t"], threadId: string, fallback: string) {
  switch (threadId) {
    case "sarah-fit":
      return t("newFeatures.directMessages.roles.hiitCoach");
    case "david-strength":
      return t("newFeatures.directMessages.roles.strengthTrainer");
    case "elena-flow":
      return t("newFeatures.directMessages.roles.mobilityCoach");
    default:
      return fallback;
  }
}

export function ChatDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ChatDetail">>();
  const { t } = useTranslation();
  const threadId = route.params?.threadId ?? "sarah-fit";
  const profile = profileLookup[threadId];
  const recipient = profile ? { ...profile, role: getRecipientRole(t, threadId, profile.role) } : {
    name: route.params?.recipientName ?? t("newFeatures.chatDetail.defaultName"),
    role: t("newFeatures.chatDetail.defaultRole"),
    avatar: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=320&q=80"
  };
  const [messages, setMessages] = useState<ChatMessage[]>(() => getStarterMessages(t));
  const [draft, setDraft] = useState("");

  const groupedDate = useMemo(() => new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }), []);

  function sendMessage() {
    const text = draft.trim();
    if (!text) {
      return;
    }

    HapticService.selection();
    const nextMessage: ChatMessage = {
      id: `${Date.now()}`,
      sender: "me",
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    };
    setMessages((current) => [...current, nextMessage]);
    setDraft("");
  }

  function insertToken(token: string) {
    HapticService.selection();
    setDraft((current) => `${current}${current.trim() ? " " : ""}${token}`);
  }

  function showThreadOptions() {
    Alert.alert(t("newFeatures.chatDetail.chatOptions"), t("newFeatures.chatDetail.optionsText"), [
      { text: t("newFeatures.chatDetail.viewCreator"), onPress: () => navigation.navigate("CreatorProfile", { creatorId: threadId }) },
      {
        text: t("newFeatures.chatDetail.clearLocalChat"),
        style: "destructive",
        onPress: () => setMessages([])
      },
      { text: t("common.cancel"), style: "cancel" }
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboardView}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color="#64748B" size={24} strokeWidth={2.6} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("CreatorProfile", { creatorId: threadId })} style={({ pressed }) => [styles.recipientButton, pressed && styles.pressed]}>
            <Image source={{ uri: recipient.avatar }} style={styles.avatar} />
            <View style={styles.recipientCopy}>
              <Text style={styles.recipientName} numberOfLines={1}>{recipient.name}</Text>
              <Text style={styles.recipientRole}>{recipient.role} - {t("newFeatures.chatDetail.online")}</Text>
            </View>
          </Pressable>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" onPress={() => Alert.alert(t("newFeatures.chatDetail.voiceCallTitle"), t("newFeatures.chatDetail.voiceCallText", { name: recipient.name }))} style={({ pressed }) => [styles.smallIconButton, pressed && styles.pressed]}>
              <Phone color="#64748B" size={18} strokeWidth={2.5} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={showThreadOptions} style={({ pressed }) => [styles.smallIconButton, pressed && styles.pressed]}>
              <MoreHorizontal color="#64748B" size={20} strokeWidth={2.6} />
            </Pressable>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.messagesContent}>
          <Text style={styles.datePill}>{groupedDate}</Text>
          {messages.length ? messages.map((message) => {
            const mine = message.sender === "me";
            return (
              <View key={message.id} style={[styles.messageRow, mine && styles.messageRowMine]}>
                <View style={[styles.messageBubble, mine && styles.messageBubbleMine]}>
                  <Text style={[styles.messageText, mine && styles.messageTextMine]}>{message.text}</Text>
                  <Text style={[styles.messageTime, mine && styles.messageTimeMine]}>{message.timestamp}</Text>
                </View>
              </View>
            );
          }) : (
            <View style={styles.emptyChatCard}>
              <Text style={styles.emptyChatTitle}>{t("newFeatures.chatDetail.clearedTitle")}</Text>
              <Text style={styles.emptyChatText}>{t("newFeatures.chatDetail.clearedText")}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.composerWrap}>
          <View style={styles.composerActions}>
            <Pressable accessibilityRole="button" onPress={() => insertToken(t("newFeatures.chatDetail.photoToken"))} style={({ pressed }) => [styles.composerIcon, pressed && styles.pressed]}>
              <Camera color="#64748B" size={18} strokeWidth={2.5} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => insertToken(t("newFeatures.chatDetail.attachmentToken"))} style={({ pressed }) => [styles.composerIcon, pressed && styles.pressed]}>
              <Paperclip color="#64748B" size={18} strokeWidth={2.5} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => Alert.alert(t("newFeatures.chatDetail.videoMessageTitle"), t("newFeatures.chatDetail.videoMessageText"))} style={({ pressed }) => [styles.composerIcon, pressed && styles.pressed]}>
              <Video color="#64748B" size={18} strokeWidth={2.5} />
            </Pressable>
          </View>
          <View style={styles.composer}>
            <TextInput value={draft} onChangeText={setDraft} placeholder={t("newFeatures.chatDetail.messagePlaceholder")} placeholderTextColor="#94A3B8" style={styles.input} multiline />
            <Pressable accessibilityRole="button" onPress={sendMessage} disabled={!draft.trim()} style={({ pressed }) => [styles.sendButton, !draft.trim() && styles.sendButtonDisabled, pressed && styles.buttonPressed]}>
              <LinearGradient colors={["#3B82F6", "#8B5CF6"]} style={styles.sendGradient}>
                <Send color="#FFFFFF" size={17} strokeWidth={2.7} />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F0F4F8"
  },
  keyboardView: {
    flex: 1
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  recipientButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 16
  },
  recipientCopy: {
    flex: 1,
    minWidth: 0
  },
  recipientName: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  recipientRole: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15
  },
  headerActions: {
    flexDirection: "row",
    gap: 6
  },
  smallIconButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  messagesContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    padding: 16,
    paddingBottom: 22
  },
  datePill: {
    alignSelf: "center",
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    color: "#64748B",
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 14
  },
  messageRow: {
    flexDirection: "row",
    marginBottom: 10
  },
  messageRowMine: {
    justifyContent: "flex-end"
  },
  messageBubble: {
    maxWidth: "78%",
    padding: 13,
    borderRadius: 20,
    borderBottomLeftRadius: 7,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  messageBubbleMine: {
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 7,
    backgroundColor: "#0A1E3D"
  },
  messageText: {
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  messageTextMine: {
    color: "#FFFFFF"
  },
  messageTime: {
    color: "#94A3B8",
    marginTop: 6,
    fontSize: 10,
    fontWeight: "800",
    textAlign: "right"
  },
  messageTimeMine: {
    color: "rgba(255,255,255,0.62)"
  },
  emptyChatCard: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
    borderRadius: 22,
    backgroundColor: "#FFFFFF"
  },
  emptyChatTitle: {
    color: "#0A1E3D",
    fontSize: 18,
    fontWeight: "900"
  },
  emptyChatText: {
    color: "#64748B",
    marginTop: 6,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19
  },
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 22 : 14,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderTopWidth: 1,
    borderTopColor: "rgba(10,30,61,0.04)"
  },
  composerActions: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
    marginBottom: 8
  },
  composerIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#F0F4F8"
  },
  composer: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 9
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 112,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 18,
    color: "#0A1E3D",
    backgroundColor: "#F0F4F8",
    fontSize: 14,
    fontWeight: "700"
  },
  sendButton: {
    width: 48,
    height: 48,
    overflow: "hidden",
    borderRadius: 18
  },
  sendButtonDisabled: {
    opacity: 0.45
  },
  sendGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  buttonPressed: {
    transform: [{ scale: 0.95 }]
  }
});
