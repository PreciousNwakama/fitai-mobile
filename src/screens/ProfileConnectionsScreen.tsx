import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import {
  BadgeCheck,
  Bell,
  ChevronLeft,
  Crown,
  MessageCircle,
  Search,
  Sparkles,
  UserPlus,
  UsersRound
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
  background: "#F0F4F8",
  card: "#FFFFFF",
  primary: "#0A1E3D",
  accent: "#3B82F6",
  purple: "#8B5CF6",
  teal: "#14B8A6",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  border: "rgba(10,30,61,0.08)"
};

export function ProfileConnectionsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ProfileConnections">>();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ConnectionTab>(route.params?.initialTab ?? "followers");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  const activeAccounts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return connectionData[activeTab].filter((account) => !normalized || `${account.name} ${account.subtitle}`.toLowerCase().includes(normalized));
  }, [activeTab, query]);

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
          <ChevronLeft color={colors.textSecondary} size={22} strokeWidth={2.6} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>{t("newFeatures.profileConnections.title", { defaultValue: "Profile Network" })}</Text>
          <Text style={styles.headerSubtitle}>{t("newFeatures.profileConnections.subtitle", { defaultValue: "Followers, following, and subscribers" })}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Bell color={colors.textSecondary} size={19} strokeWidth={2.5} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <LinearGradient colors={["#FFFFFF", "#EEF6FF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <UsersRound color="#FFFFFF" size={24} strokeWidth={2.8} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>{t("newFeatures.profileConnections.heroTitle", { defaultValue: "Your FitAI Circle" })}</Text>
            <Text style={styles.heroText}>{t("newFeatures.profileConnections.heroText", { defaultValue: "People who follow your journey, creators you learn from, and members subscribed to your updates." })}</Text>
          </View>
        </LinearGradient>

        <View style={styles.tabRow}>
          {connectionTabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <Pressable key={tab.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectTab(tab.id)} style={({ pressed }) => [styles.tabButton, selected && styles.tabButtonActive, pressed && styles.pressed]}>
                <Text style={[styles.tabCount, selected && styles.tabCountActive]}>{tab.count}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.tabLabel, selected && styles.tabLabelActive]}>
                  {t(tab.labelKey, { defaultValue: tab.defaultLabel })}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.searchBar}>
          <Search color={colors.textSecondary} size={17} strokeWidth={2.5} />
          <TextInput value={query} onChangeText={setQuery} placeholder={t("common.search", { defaultValue: "Search" })} placeholderTextColor={colors.textMuted} style={styles.searchInput} />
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
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: colors.background
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF0F7",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)"
  },
  headerCopy: {
    flex: 1
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.primary,
    letterSpacing: -0.2
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary
  },
  content: {
    paddingHorizontal: 18,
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
    gap: 8,
    marginTop: 16
  },
  tabButton: {
    flex: 1,
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border
  },
  tabButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  tabCount: {
    fontSize: 17,
    fontWeight: "900",
    color: colors.primary
  },
  tabCountActive: {
    color: "#FFFFFF"
  },
  tabLabel: {
    marginTop: 2,
    maxWidth: "96%",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.2,
    color: colors.textSecondary
  },
  tabLabelActive: {
    color: "#EAF2FF"
  },
  searchBar: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    marginTop: 14,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border
  },
  searchInput: {
    flex: 1,
    padding: 0,
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700"
  },
  listCard: {
    marginTop: 14,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.07,
    shadowRadius: 22,
    elevation: 4
  },
  accountRow: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.06)"
  },
  accountRowLast: {
    borderBottomWidth: 0
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 18,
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
    fontSize: 15,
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
    minWidth: 44,
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: "#F0F4F8",
    borderWidth: 1,
    borderColor: colors.border
  },
  rowActionPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  rowActionText: {
    fontSize: 11,
    fontWeight: "900",
    color: colors.primary
  },
  rowActionTextPrimary: {
    color: "#FFFFFF"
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
