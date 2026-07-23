import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, MessageCircle, Plus, Search, Video } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type DirectMessageThread = {
  id: string;
  name: string;
  role: string;
  avatar: string;
  lastMessage: string;
  timestamp: string;
  unread: number;
  online?: boolean;
};

const threads: DirectMessageThread[] = [
  {
    id: "sarah-fit",
    name: "Sarah Miller",
    role: "HIIT Coach",
    avatar: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=320&q=80",
    lastMessage: "I can send you the lower-impact version after class.",
    timestamp: "2m",
    unread: 2,
    online: true
  },
  {
    id: "david-strength",
    name: "David Chen",
    role: "Strength Trainer",
    avatar: "https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?auto=format&fit=crop&w=320&q=80",
    lastMessage: "Try 3 sets first, then add volume next week.",
    timestamp: "18m",
    unread: 0,
    online: true
  },
  {
    id: "elena-flow",
    name: "Elena Rodriguez",
    role: "Mobility Coach",
    avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=80",
    lastMessage: "Your recovery routine looks solid.",
    timestamp: "1h",
    unread: 1
  }
];

export function DirectMessagesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [query, setQuery] = useState("");

  const filteredThreads = useMemo(
    () => threads.filter((thread) => `${thread.name} ${thread.role} ${thread.lastMessage}`.toLowerCase().includes(query.trim().toLowerCase())),
    [query]
  );

  function openNewMessageActions() {
    HapticService.selection();
    Alert.alert("New Message", "Choose who you want to message.", [
      { text: "Sarah Miller", onPress: () => navigation.navigate("ChatDetail", { threadId: "sarah-fit", recipientName: "Sarah Miller" }) },
      { text: "David Chen", onPress: () => navigation.navigate("ChatDetail", { threadId: "david-strength", recipientName: "David Chen" }) },
      { text: "Cancel", style: "cancel" }
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <ChevronLeft color="#64748B" size={24} strokeWidth={2.6} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Messages</Text>
          <Text style={styles.headerSubtitle}>Creators and community chats</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Bell color="#64748B" size={20} strokeWidth={2.5} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <LinearGradient colors={["#0A1E3D", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroGradient}>
            <View>
              <Text style={styles.heroEyebrow}>Direct Messaging</Text>
              <Text style={styles.heroTitle}>Talk to creators, trainers, and friends.</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={openNewMessageActions} style={({ pressed }) => [styles.newButton, pressed && styles.buttonPressed]}>
              <Plus color="#0A1E3D" size={18} strokeWidth={3} />
              <Text style={styles.newButtonText}>New</Text>
            </Pressable>
          </LinearGradient>
        </View>

        <View style={styles.searchBar}>
          <Search color="#64748B" size={18} strokeWidth={2.5} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search messages..." placeholderTextColor="#94A3B8" style={styles.searchInput} />
        </View>

        <View style={styles.threadList}>
          {filteredThreads.map((thread) => (
            <Pressable
              key={thread.id}
              accessibilityRole="button"
              onPress={() => navigation.navigate("ChatDetail", { threadId: thread.id, recipientName: thread.name })}
              style={({ pressed }) => [styles.threadRow, pressed && styles.pressed]}
            >
              <View style={styles.avatarWrap}>
                <Image source={{ uri: thread.avatar }} style={styles.avatar} />
                {thread.online ? <View style={styles.onlineDot} /> : null}
              </View>
              <View style={styles.threadCopy}>
                <View style={styles.threadTitleRow}>
                  <Text style={styles.threadName} numberOfLines={1}>{thread.name}</Text>
                  <Text style={styles.threadTime}>{thread.timestamp}</Text>
                </View>
                <Text style={styles.threadRole}>{thread.role}</Text>
                <Text style={styles.threadMessage} numberOfLines={1}>{thread.lastMessage}</Text>
              </View>
              {thread.unread ? (
                <View style={styles.unreadPill}>
                  <Text style={styles.unreadText}>{thread.unread}</Text>
                </View>
              ) : (
                <Video color="#94A3B8" size={18} strokeWidth={2.4} />
              )}
            </Pressable>
          ))}
        </View>

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("CommunityChat", { channelId: "general" })} style={({ pressed }) => [styles.groupChatCard, pressed && styles.pressed]}>
          <View style={styles.groupIcon}>
            <MessageCircle color="#3B82F6" size={22} strokeWidth={2.7} />
          </View>
          <View style={styles.threadCopy}>
            <Text style={styles.threadName}>Community Group Chat</Text>
            <Text style={styles.threadMessage}>127 members online right now</Text>
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F0F4F8"
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.92)"
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  headerSubtitle: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    padding: 16,
    paddingBottom: 40
  },
  heroCard: {
    overflow: "hidden",
    borderRadius: 24,
    marginBottom: 14
  },
  heroGradient: {
    minHeight: 156,
    justifyContent: "space-between",
    padding: 20
  },
  heroEyebrow: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase"
  },
  heroTitle: {
    color: "#FFFFFF",
    maxWidth: 270,
    marginTop: 7,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  newButton: {
    alignSelf: "flex-start",
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#FFFFFF"
  },
  newButtonText: {
    color: "#0A1E3D",
    fontSize: 12,
    fontWeight: "900"
  },
  searchBar: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    marginBottom: 14
  },
  searchInput: {
    flex: 1,
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "700"
  },
  threadList: {
    overflow: "hidden",
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  threadRow: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  avatarWrap: {
    position: "relative"
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18
  },
  onlineDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: "#10B981",
    borderWidth: 2,
    borderColor: "#FFFFFF"
  },
  threadCopy: {
    flex: 1,
    minWidth: 0
  },
  threadTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  threadName: {
    color: "#0A1E3D",
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  threadTime: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "800"
  },
  threadRole: {
    color: "#3B82F6",
    marginTop: 2,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  threadMessage: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  unreadPill: {
    minWidth: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#3B82F6"
  },
  unreadText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900"
  },
  groupChatCard: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  groupIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  }
});
