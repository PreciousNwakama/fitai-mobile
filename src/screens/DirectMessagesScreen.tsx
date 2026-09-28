import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Archive,
  BadgeCheck,
  Bell,
  ChevronLeft,
  MessageCircle,
  Plus,
  Search,
  UsersRound,
  Video
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { useAuth } from "../data/auth";
import { loadDirectThreads, subscribeToUserThreads } from "../services/MessagingService";

type InboxTab = "private" | "groups" | "archived";

type DirectMessageThread = {
  id: string;
  name: string;
  roleKey: string;
  avatar: string;
  lastMessageKey: string;
  lastMessage?: string;
  timestamp: string;
  unread: number;
  type: InboxTab;
  online?: boolean;
  creator?: boolean;
  verified?: boolean;
  members?: number;
  otherUserId?: string;
};

type SocialAccount = {
  id: string;
  name: string;
  subtitleKey: string;
  avatar: string;
  creator?: boolean;
  verified?: boolean;
};

const inboxTabs: Array<{ id: InboxTab; labelKey: string; icon: typeof MessageCircle }> = [
  { id: "private", labelKey: "newFeatures.directMessages.tabs.private", icon: MessageCircle },
  { id: "groups", labelKey: "newFeatures.directMessages.tabs.groups", icon: UsersRound },
  { id: "archived", labelKey: "newFeatures.directMessages.tabs.archived", icon: Archive }
];

const threads: DirectMessageThread[] = [
  {
    id: "sarah-fit",
    name: "Sarah Miller",
    roleKey: "newFeatures.directMessages.roles.hiitCoach",
    avatar: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=320&q=80",
    lastMessageKey: "newFeatures.directMessages.messages.sarah",
    timestamp: "2m",
    unread: 2,
    type: "private",
    online: true,
    creator: true,
    verified: true
  },
  {
    id: "david-strength",
    name: "David Chen",
    roleKey: "newFeatures.directMessages.roles.strengthTrainer",
    avatar: "https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?auto=format&fit=crop&w=320&q=80",
    lastMessageKey: "newFeatures.directMessages.messages.david",
    timestamp: "18m",
    unread: 0,
    type: "private",
    online: true,
    creator: true
  },
  {
    id: "elena-flow",
    name: "Elena Rodriguez",
    roleKey: "newFeatures.directMessages.roles.mobilityCoach",
    avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=80",
    lastMessageKey: "newFeatures.directMessages.messages.elena",
    timestamp: "1h",
    unread: 1,
    type: "private",
    creator: true,
    verified: true
  },
  {
    id: "fitai-general",
    name: "Peefit Daily Crew",
    roleKey: "newFeatures.directMessages.roles.communityGroup",
    avatar: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=320&q=80",
    lastMessageKey: "newFeatures.directMessages.messages.crew",
    timestamp: "12m",
    unread: 8,
    type: "groups",
    members: 127
  },
  {
    id: "meal-prep-group",
    name: "Meal Prep Circle",
    roleKey: "newFeatures.directMessages.roles.nutritionGroup",
    avatar: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=320&q=80",
    lastMessageKey: "newFeatures.directMessages.messages.mealPrep",
    timestamp: "2h",
    unread: 0,
    type: "groups",
    members: 64
  },
  {
    id: "old-coach-chat",
    name: "Coach Archive",
    roleKey: "newFeatures.directMessages.roles.archivedChat",
    avatar: "https://images.unsplash.com/photo-1549060279-7e168fcee0c2?auto=format&fit=crop&w=320&q=80",
    lastMessageKey: "newFeatures.directMessages.messages.archive",
    timestamp: "May 14",
    unread: 0,
    type: "archived"
  }
];

const followers: SocialAccount[] = [
  {
    id: "mia",
    name: "Mia Carter",
    subtitleKey: "newFeatures.directMessages.roles.followsYou",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80",
    verified: true
  },
  {
    id: "noah",
    name: "Noah James",
    subtitleKey: "newFeatures.directMessages.roles.mutualGoals",
    avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80"
  }
];

const following: SocialAccount[] = [
  {
    id: "sarah-fit",
    name: "Sarah Miller",
    subtitleKey: "newFeatures.directMessages.roles.creatorHiit",
    avatar: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=240&q=80",
    creator: true,
    verified: true
  },
  {
    id: "elena-flow",
    name: "Elena Rodriguez",
    subtitleKey: "newFeatures.directMessages.roles.creatorMobility",
    avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=240&q=80",
    creator: true,
    verified: true
  }
];

export function DirectMessagesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<InboxTab>("private");
  const [socialList, setSocialList] = useState<"followers" | "following" | null>(null);
  const [remoteThreads, setRemoteThreads] = useState<DirectMessageThread[] | null>(null);

  useEffect(() => {
    if (!user?.id) { setRemoteThreads(null); return; }
    let mounted = true;
    const load = async () => {
      try {
        const loaded = await loadDirectThreads(user.id);
        if (mounted) setRemoteThreads(loaded.map((thread) => ({ id: thread.id, otherUserId: thread.otherUserId || undefined, name: thread.title || (thread.threadType === "group" ? "Peefit group" : "Peefit member"), roleKey: thread.threadType === "group" ? "newFeatures.directMessages.roles.communityGroup" : "newFeatures.directMessages.roles.communityMember", avatar: thread.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=240&q=80", lastMessageKey: "newFeatures.directMessages.messages.noMessages", lastMessage: thread.lastMessage, timestamp: formatThreadTime(thread.lastMessageAt), unread: thread.unread, type: thread.threadType === "group" ? "groups" as const : thread.threadType === "archived" ? "archived" as const : "private" as const, online: false })));
      } catch { if (mounted) setRemoteThreads([]); }
    };
    void load();
    const unsubscribe = subscribeToUserThreads(user.id, () => { void load(); });
    return () => { mounted = false; unsubscribe(); };
  }, [user?.id]);

  const filteredThreads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const source = remoteThreads ?? threads;
    return source
      .filter((thread) => thread.type === activeTab)
      .filter((thread) => !normalizedQuery || `${thread.name} ${t(thread.roleKey)} ${thread.lastMessage ?? t(thread.lastMessageKey)}`.toLowerCase().includes(normalizedQuery));
  }, [activeTab, query, remoteThreads, t]);

  function openNewMessageActions() {
    HapticService.selection();
    Alert.alert(t("newFeatures.directMessages.newMessageTitle"), t("newFeatures.directMessages.newMessageText"), [
      { text: t("newFeatures.directMessages.messageSarah"), onPress: () => navigation.navigate("ChatDetail", { threadId: "sarah-fit", recipientName: "Sarah Miller" }) },
      { text: t("newFeatures.directMessages.createGroup"), onPress: () => navigation.navigate("CommunityChat", { channelId: "general" }) },
      { text: t("common.cancel"), style: "cancel" }
    ]);
  }

  function openThread(thread: DirectMessageThread) {
    HapticService.selection();
    if (thread.type === "groups") {
      navigation.navigate("CommunityChat", { channelId: getGroupChannelId(thread.id) });
      return;
    }

    navigation.navigate("ChatDetail", { threadId: thread.id, recipientUserId: thread.otherUserId, recipientName: thread.name });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <ChevronLeft color="#64748B" size={22} strokeWidth={2.6} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>{t("newFeatures.directMessages.title")}</Text>
          <Text style={styles.headerSubtitle}>{t("newFeatures.directMessages.subtitle")}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Bell color="#64748B" size={19} strokeWidth={2.5} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.searchBar}>
          <Search color="#64748B" size={17} strokeWidth={2.5} />
          <TextInput value={query} onChangeText={setQuery} placeholder={t("newFeatures.directMessages.searchPlaceholder")} placeholderTextColor="#94A3B8" style={styles.searchInput} />
          <Pressable accessibilityRole="button" onPress={openNewMessageActions} style={({ pressed }) => [styles.newIconButton, pressed && styles.buttonPressed]}>
            <Plus color="#FFFFFF" size={18} strokeWidth={3} />
          </Pressable>
        </View>

        <View style={styles.segmented}>
          {inboxTabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  HapticService.selection();
                  setActiveTab(tab.id);
                }}
                style={({ pressed }) => [styles.segment, selected && styles.segmentActive, pressed && styles.pressed]}
              >
                <Icon color={selected ? "#FFFFFF" : "#64748B"} size={15} strokeWidth={2.5} />
                <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>{t(tab.labelKey)}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.threadList}>
          {filteredThreads.map((thread) => (
            <Pressable key={thread.id} accessibilityRole="button" onPress={() => openThread(thread)} style={({ pressed }) => [styles.threadRow, pressed && styles.pressed]}>
              <View style={styles.avatarWrap}>
                <Image source={{ uri: thread.avatar }} style={styles.avatar} />
                {thread.online ? <View style={styles.onlineDot} /> : null}
              </View>
              <View style={styles.threadCopy}>
                <View style={styles.threadTitleRow}>
                  <View style={styles.identityRow}>
                    <Text style={styles.threadName} numberOfLines={1}>{thread.name}</Text>
                    {thread.creator ? <CreatorBadge /> : null}
                    {thread.verified ? <VerifiedBadge /> : null}
                  </View>
                  <Text style={styles.threadTime}>{thread.timestamp}</Text>
                </View>
                <Text style={styles.threadRole}>{thread.members ? t("newFeatures.directMessages.members", { count: thread.members }) : t(thread.roleKey)}</Text>
                <Text style={styles.threadMessage} numberOfLines={1}>{thread.lastMessage ?? t(thread.lastMessageKey, { defaultValue: "No messages yet" })}</Text>
              </View>
              {thread.unread ? (
                <View style={styles.unreadPill}>
                  <Text style={styles.unreadText}>{thread.unread}</Text>
                </View>
              ) : (
                <Video color="#94A3B8" size={17} strokeWidth={2.4} />
              )}
            </Pressable>
          ))}
        </View>

        <SocialStats
          followersCount={followers.length}
          followingCount={following.length}
          onFollowers={() => setSocialList("followers")}
          onFollowing={() => setSocialList("following")}
          followersLabel={t("newFeatures.directMessages.followers")}
          followingLabel={t("newFeatures.directMessages.followingCreators")}
        />

      </ScrollView>

      <SocialListModal
        visible={Boolean(socialList)}
        title={socialList === "followers" ? t("newFeatures.directMessages.followers") : t("newFeatures.directMessages.followingCreators")}
        accounts={socialList === "followers" ? followers : following}
        onClose={() => setSocialList(null)}
        onPress={(account) => {
          setSocialList(null);
          account.creator ? navigation.navigate("CreatorProfile", { creatorId: account.id }) : navigation.navigate("ChatDetail", { threadId: account.id, recipientName: account.name });
        }}
      />
    </SafeAreaView>
  );
}

function formatThreadTime(value: string) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  return minutes < 60 ? `${minutes}m` : minutes < 1440 ? `${Math.round(minutes / 60)}h` : `${Math.round(minutes / 1440)}d`;
}

function getGroupChannelId(threadId: string) {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(threadId)) return threadId;
  if (threadId === "meal-prep-group") {
    return "nutrition";
  }

  return "general";
}

function SocialStats({
  followersCount,
  followingCount,
  followersLabel,
  followingLabel,
  onFollowers,
  onFollowing
}: {
  followersCount: number;
  followingCount: number;
  followersLabel: string;
  followingLabel: string;
  onFollowers: () => void;
  onFollowing: () => void;
}) {
  return (
    <View style={styles.socialStatsRow}>
      <Pressable accessibilityRole="button" onPress={onFollowers} style={({ pressed }) => [styles.socialStatBox, pressed && styles.pressed]}>
        <Text style={styles.socialStatNumber}>{followersCount}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={styles.socialStatLabel}>{followersLabel}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onFollowing} style={({ pressed }) => [styles.socialStatBox, pressed && styles.pressed]}>
        <Text style={styles.socialStatNumber}>{followingCount}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={styles.socialStatLabel}>{followingLabel}</Text>
      </Pressable>
    </View>
  );
}

function SocialListModal({ visible, title, accounts, onClose, onPress }: { visible: boolean; title: string; accounts: SocialAccount[]; onClose: () => void; onPress: (account: SocialAccount) => void }) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.socialModalOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.socialModalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.socialModalTitle}>{title}</Text>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.socialListContent}>
            {accounts.map((account) => (
              <Pressable key={account.id} accessibilityRole="button" onPress={() => onPress(account)} style={({ pressed }) => [styles.socialListRow, pressed && styles.pressed]}>
                <Image source={{ uri: account.avatar }} style={styles.socialListAvatar} />
                <View style={styles.socialListCopy}>
                  <View style={styles.socialNameRow}>
                    <Text numberOfLines={1} style={styles.socialListName}>{account.name}</Text>
                    {account.verified ? <VerifiedBadge small /> : null}
                    {account.creator ? <CreatorBadge /> : null}
                  </View>
                  <Text numberOfLines={1} style={styles.socialListSubtitle}>{t(account.subtitleKey)}</Text>
                </View>
                <Text style={styles.socialListAction}>{account.creator ? t("profile.view", { defaultValue: "View" }) : t("newFeatures.directMessages.message", { defaultValue: "Message" })}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function VerifiedBadge({ small }: { small?: boolean }) {
  return (
    <View style={[styles.verifiedBadge, small && styles.verifiedBadgeSmall]}>
      <BadgeCheck color="#FFFFFF" size={small ? 10 : 11} strokeWidth={3} />
    </View>
  );
}

function CreatorBadge() {
  const { t } = useTranslation();

  return (
    <View style={styles.creatorBadge}>
      <Text style={styles.creatorBadgeText}>{t("newFeatures.common.creator")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F0F4F8"
  },
  header: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.96)"
  },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  headerSubtitle: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    padding: 14,
    paddingBottom: 28
  },
  searchBar: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 13,
    paddingRight: 5,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    marginBottom: 10,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 22,
    elevation: 4
  },
  searchInput: {
    flex: 1,
    color: "#0A1E3D",
    fontSize: 12,
    fontWeight: "700"
  },
  newIconButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#0A1E3D"
  },
  segmented: {
    flexDirection: "row",
    gap: 7,
    padding: 5,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.76)",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    marginBottom: 12
  },
  segment: {
    flex: 1,
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 15
  },
  segmentActive: {
    backgroundColor: "#0A1E3D"
  },
  segmentText: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  segmentTextActive: {
    color: "#FFFFFF"
  },
  threadList: {
    overflow: "hidden",
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4
  },
  threadRow: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  avatarWrap: {
    position: "relative"
  },
  avatar: {
    width: 50,
    height: 50,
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
    gap: 8
  },
  identityRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  threadName: {
    color: "#0A1E3D",
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  threadTime: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "800"
  },
  threadRole: {
    color: "#3B82F6",
    marginTop: 2,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  threadMessage: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  unreadPill: {
    minWidth: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#3B82F6"
  },
  unreadText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900"
  },
  creatorBadge: {
    minHeight: 17,
    justifyContent: "center",
    paddingHorizontal: 6,
    borderRadius: 999,
    backgroundColor: "rgba(139,92,246,0.1)"
  },
  creatorBadgeText: {
    color: "#7C3AED",
    fontSize: 8,
    fontWeight: "900",
    lineHeight: 11
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#3B82F6"
  },
  verifiedBadgeSmall: {
    width: 14,
    height: 14,
    borderRadius: 7
  },
  socialStatsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14
  },
  socialStatBox: {
    flex: 1,
    minHeight: 72,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 3
  },
  socialStatNumber: {
    color: "#0A1E3D",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 23
  },
  socialStatLabel: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textAlign: "center",
    textTransform: "uppercase"
  },
  socialModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.22)"
  },
  socialModalSheet: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    maxHeight: "72%",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)"
  },
  modalHandle: {
    width: 46,
    height: 4,
    alignSelf: "center",
    borderRadius: 2,
    backgroundColor: "rgba(100,116,139,0.28)",
    marginBottom: 14
  },
  socialModalTitle: {
    color: "#0A1E3D",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23,
    marginBottom: 10
  },
  socialListContent: {
    paddingBottom: 12
  },
  socialListRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.05)"
  },
  socialListAvatar: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: "#E8EDF5"
  },
  socialListCopy: {
    flex: 1,
    minWidth: 0
  },
  socialNameRow: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  socialListName: {
    color: "#0A1E3D",
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  socialListSubtitle: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  socialListAction: {
    color: "#3B82F6",
    fontSize: 11,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  }
});
