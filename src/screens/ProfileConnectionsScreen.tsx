import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  BadgeCheck,
  ChevronLeft,
  Crown,
  MessageCircle,
  Search,
  Sparkles,
  UserPlus,
  X
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type ConnectionTab = "followers" | "following" | "subscribers";

type ConnectionAccount = {
  id: string;
  name: string;
  subtitle: string;
  avatar: string;
  creator?: boolean;
  verified?: boolean;
  subscriber?: boolean;
  action: "message" | "view" | "follow";
};

const connectionTabs: { id: ConnectionTab; labelKey: string; defaultLabel: string; count: string }[] = [
  { id: "followers", labelKey: "newFeatures.directMessages.followers", defaultLabel: "Followers", count: "1.2k" },
  { id: "following", labelKey: "newFeatures.directMessages.followingCreators", defaultLabel: "Following", count: "312" },
  { id: "subscribers", labelKey: "newFeatures.profileConnections.subscribers", defaultLabel: "Subscribers", count: "86" }
];

const connectionData: Record<ConnectionTab, ConnectionAccount[]> = {
  followers: [
    {
      id: "mia-carter",
      name: "Mia Carter",
      subtitle: "Follows you - Lose Fat goal",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80",
      verified: true,
      action: "message"
    },
    {
      id: "noah-james",
      name: "Noah James",
      subtitle: "3 mutual goals - Active today",
      avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80",
      action: "message"
    },
    {
      id: "amara-lee",
      name: "Amara Lee",
      subtitle: "Follows you - Meal prep streak",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80",
      verified: true,
      action: "message"
    }
  ],
  following: [
    {
      id: "sarah-fit",
      name: "Sarah Miller",
      subtitle: "Creator - HIIT Coach",
      avatar: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=240&q=80",
      creator: true,
      verified: true,
      action: "view"
    },
    {
      id: "elena-flow",
      name: "Elena Rodriguez",
      subtitle: "Creator - Mobility and recovery",
      avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=240&q=80",
      creator: true,
      verified: true,
      action: "view"
    },
    {
      id: "david-strength",
      name: "David Chen",
      subtitle: "Creator - Strength programs",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80",
      creator: true,
      action: "view"
    }
  ],
  subscribers: [
    {
      id: "alex-rivera",
      name: "Alex Rivera",
      subtitle: "Premium subscriber - 4 months",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80",
      subscriber: true,
      action: "message"
    },
    {
      id: "emma-wilson",
      name: "Emma Wilson",
      subtitle: "VIP subscriber - Recipe pack",
      avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80",
      verified: true,
      subscriber: true,
      action: "message"
    },
    {
      id: "james-wilson",
      name: "James Wilson",
      subtitle: "Trial subscriber - Joined this week",
      avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=240&q=80",
      subscriber: true,
      action: "follow"
    }
  ]
};

const colors = {
  background: "#F5F0EB",
  card: "#FFFFFF",
  primary: "#1A1A2E",
  accent: "#6B38D4",
  purple: "#8B5CF6",
  teal: "#14B8A6",
  textSecondary: "#494454",
  textMuted: "#94A3B8",
  border: "rgba(26,26,46,0.08)"
};

export function ProfileConnectionsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ProfileConnections">>();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ConnectionTab>(route.params?.initialTab ?? "followers");
  const [query, setQuery] = useState("");
  const [hiddenAccounts, setHiddenAccounts] = useState<string[]>([]);

  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  const activeAccounts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return connectionData[activeTab].filter((account) => !hiddenAccounts.includes(account.id) && (!normalized || `${account.name} ${account.subtitle}`.toLowerCase().includes(normalized)));
  }, [activeTab, query, hiddenAccounts]);

  function selectTab(tab: ConnectionTab) {
    HapticService.selection();
    setActiveTab(tab);
  }

  function openAccount(account: ConnectionAccount) {
    HapticService.selection();
    if (account.creator) {
      navigation.navigate("CreatorProfile", { creatorId: account.id });
      return;
    }
    navigation.navigate("UserProfile", { userId: account.id });
  }

  function handleAction(account: ConnectionAccount) {
    HapticService.selection();
    if (account.action === "view") {
      navigation.navigate("CreatorProfile", { creatorId: account.id });
      return;
    }

    if (account.action === "follow") {
      navigation.navigate("UserProfile", { userId: account.id });
      return;
    }

    navigation.navigate("ChatDetail", { threadId: account.id, recipientName: account.name });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <ChevronLeft color={colors.primary} size={24} strokeWidth={2.7} />
        </Pressable>
        <Text numberOfLines={1} style={styles.headerTitle}>iamfitai</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.tabShell}>
        <View style={styles.tabRow}>
          {connectionTabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <Pressable key={tab.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectTab(tab.id)} style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
                <Text style={[styles.tabCount, selected && styles.tabCountActive]}>{tab.count}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.76} style={[styles.tabLabel, selected && styles.tabLabelActive]}>
                  {t(tab.labelKey, { defaultValue: tab.defaultLabel })}
                </Text>
                <View style={[styles.tabIndicator, selected && styles.tabIndicatorActive]} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.searchBar}>
          <Search color={colors.textSecondary} size={17} strokeWidth={2.5} />
          <TextInput value={query} onChangeText={setQuery} placeholder={t("common.search", { defaultValue: "Search" })} placeholderTextColor={colors.textMuted} style={styles.searchInput} />
        </View>

        <View style={styles.sortRow}>
          <Text style={styles.sortText}>{t("newFeatures.profileConnections.sortBy", { defaultValue: "Sort by" })} <Text style={styles.sortStrong}>{t("newFeatures.profileConnections.defaultSort", { defaultValue: "Default" })}</Text></Text>
          <Text style={styles.sortIcon}>↓↑</Text>
        </View>

        <View style={styles.listCard}>
          {activeAccounts.map((account, index) => (
            <Pressable key={account.id} accessibilityRole="button" onPress={() => openAccount(account)} style={({ pressed }) => [styles.accountRow, index === activeAccounts.length - 1 && styles.accountRowLast, pressed && styles.pressed]}>
              <Image source={{ uri: account.avatar }} style={styles.avatar} />
              <View style={styles.accountCopy}>
                <View style={styles.nameRow}>
                  <Text numberOfLines={1} style={styles.accountName}>{account.name}</Text>
                  {account.creator ? <CreatorBadge /> : null}
                  {account.verified ? <VerifiedBadge /> : null}
                  {account.subscriber ? <SubscriberBadge /> : null}
                </View>
                <Text numberOfLines={1} style={styles.accountSubtitle}>{account.subtitle}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => handleAction(account)} style={({ pressed }) => [styles.rowAction, account.action === "view" && styles.rowActionPrimary, pressed && styles.buttonPressed]}>
                {account.action === "message" ? <MessageCircle color={colors.primary} size={15} strokeWidth={2.6} /> : account.action === "follow" ? <UserPlus color={colors.primary} size={15} strokeWidth={2.6} /> : <Sparkles color="#FFFFFF" size={15} strokeWidth={2.6} />}
                <Text style={[styles.rowActionText, account.action === "view" && styles.rowActionTextPrimary]}>
                  {account.action === "view"
                    ? t("profile.view", { defaultValue: "View" })
                    : account.action === "follow"
                      ? t("newFeatures.profileConnections.follow", { defaultValue: "Follow" })
                      : t("newFeatures.directMessages.message", { defaultValue: "Message" })}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("common.hide", { defaultValue: "Hide from this list" })} onPress={(event) => { event.stopPropagation(); setHiddenAccounts((current) => [...current, account.id]); }} hitSlop={8} style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                <X color={colors.textSecondary} size={18} strokeWidth={2.4} />
              </Pressable>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function VerifiedBadge() {
  return (
    <View style={styles.verifiedBadge}>
      <BadgeCheck color="#FFFFFF" size={10} strokeWidth={3} />
    </View>
  );
}

function CreatorBadge() {
  return (
    <View style={styles.creatorBadge}>
      <Crown color={colors.purple} size={10} strokeWidth={3} />
      <Text style={styles.creatorBadgeText}>Creator</Text>
    </View>
  );
}

function SubscriberBadge() {
  return (
    <View style={styles.subscriberBadge}>
      <Sparkles color={colors.teal} size={10} strokeWidth={3} />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26,26,46,0.06)"
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent"
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "900",
    color: colors.primary,
    letterSpacing: -0.2
  },
  headerSpacer: {
    width: 36,
    height: 36
  },
  tabShell: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26,26,46,0.06)"
  },
  content: {
    paddingHorizontal: 14,
    paddingBottom: 32
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 5
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary
  },
  heroCopy: {
    flex: 1
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.primary
  },
  heroText: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    color: colors.textSecondary
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8
  },
  tabButton: {
    flex: 1,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4
  },
  tabCount: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.textMuted
  },
  tabCountActive: {
    color: colors.primary
  },
  tabLabel: {
    marginTop: 2,
    maxWidth: "96%",
    fontSize: 11,
    fontWeight: "800",
    color: colors.textSecondary
  },
  tabLabelActive: {
    color: colors.primary
  },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    left: 10,
    right: 10,
    height: 2,
    borderRadius: 2,
    backgroundColor: "transparent"
  },
  tabIndicatorActive: {
    backgroundColor: colors.primary
  },
  searchBar: {
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 12,
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: "#E9EEF5"
  },
  searchInput: {
    flex: 1,
    padding: 0,
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700"
  },
  listCard: {
    marginTop: 8
  },
  sortRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12
  },
  sortText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "600"
  },
  sortStrong: {
    fontWeight: "900"
  },
  sortIcon: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: "600",
    lineHeight: 26
  },
  accountRow: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8
  },
  accountRowLast: {
    borderBottomWidth: 0
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#E2E8F0"
  },
  accountCopy: {
    flex: 1,
    minWidth: 0
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  accountName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "900",
    color: colors.primary
  },
  accountSubtitle: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary
  },
  rowAction: {
    minWidth: 84,
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: "#E9EEF5"
  },
  rowActionPrimary: {
    backgroundColor: colors.accent
  },
  rowActionText: {
    fontSize: 12,
    fontWeight: "900",
    color: colors.primary
  },
  rowActionTextPrimary: {
    color: "#FFFFFF"
  },
  removeButton: {
    width: 24,
    height: 34,
    alignItems: "center",
    justifyContent: "center"
  },
  verifiedBadge: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent
  },
  creatorBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(139,92,246,0.12)"
  },
  creatorBadgeText: {
    fontSize: 8,
    fontWeight: "900",
    color: colors.purple
  },
  subscriberBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20,184,166,0.12)"
  },
  pressed: {
    opacity: 0.72
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  }
});
