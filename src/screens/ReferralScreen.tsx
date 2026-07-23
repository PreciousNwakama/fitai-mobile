import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeft,
  BadgePercent,
  Camera,
  Check,
  Copy,
  Crown,
  Gift,
  HelpCircle,
  LockKeyhole,
  Mail,
  MessageCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  UsersRound
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, type DimensionValue } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type Tier = "Silver" | "Gold" | "Platinum";
type ReferralStatus = "Joined" | "Subscribed" | "Pending";

type Milestone = {
  id: number;
  name: string;
  description: string;
  icon: typeof Star;
  isReached: boolean;
};

type ReferralHistoryItem = {
  id: number;
  name: string;
  status: ReferralStatus;
  xpEarned: number;
  date: string;
  initials: string;
  badge?: string;
};

const rewardColors = {
  background: "#F0F4F8",
  surface: "#FFFFFF",
  surfaceSoft: "#EAEEF2",
  primary: "#0A1E3D",
  secondary: "#3B82F6",
  tertiary: "#8B5CF6",
  success: "#10B981",
  warning: "#F59E0B",
  danger: "#EF4444",
  textSecondary: "#475569",
  textMuted: "#94A3B8",
  border: "rgba(10,30,61,0.08)"
};

const referralData = {
  tier: "Silver" as Tier,
  invitedCount: 3,
  goalCount: 10,
  level: 2,
  progressPercentage: 30,
  inviteLink: "fitai.app/ref/fit_user_88",
  milestones: [
    { id: 1, name: "50 XP Points", description: "For your first friend joined", icon: Star, isReached: true },
    { id: 2, name: "Supporter Badge", description: "3 friends joined", icon: ShieldCheck, isReached: true },
    { id: 3, name: "20% Off Premium", description: "Invite 5 friends", icon: BadgePercent, isReached: false },
    { id: 4, name: "1 Month FREE Premium", description: "Invite 10 friends", icon: Crown, isReached: false }
  ] satisfies Milestone[],
  referralHistory: [
    { id: 1, name: "Mike Thompson", status: "Joined", xpEarned: 50, date: "Oct 20", initials: "MT" },
    { id: 2, name: "Elena Rodriguez", status: "Subscribed", xpEarned: 150, badge: "Supporter", date: "Oct 15", initials: "ER" },
    { id: 3, name: "James Wilson", status: "Pending", xpEarned: 0, date: "Oct 24", initials: "JW" }
  ] satisfies ReferralHistoryItem[]
};

const milestoneMarkers = [1, 3, 5, 10, 25];

export function ReferralScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const entrance = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const [copied, setCopied] = useState(false);

  const remainingToGold = Math.max(0, referralData.goalCount - referralData.invitedCount);
  const totalXp = useMemo(() => referralData.referralHistory.reduce((sum, item) => sum + item.xpEarned, 0), []);

  const cardStyle = {
    opacity: entrance,
    transform: [
      {
        translateY: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0]
        })
      }
    ]
  };

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      tension: 72,
      friction: 10,
      useNativeDriver: true
    }).start();

    Animated.timing(progress, {
      toValue: referralData.progressPercentage,
      duration: 900,
      useNativeDriver: false
    }).start();
  }, [entrance, progress]);

  function goBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Profile" });
  }

  async function copyInviteLink() {
    HapticService.success();
    await Clipboard.setStringAsync(referralData.inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function shareInvite(method?: string) {
    HapticService.selection();
    await Share.share({
      title: "Join me on FitAI",
      message: `Join me on FitAI and start your health journey: ${referralData.inviteLink}${method ? `\n\nShared via ${method}` : ""}`
    });
  }

  function showHelp() {
    HapticService.selection();
    Alert.alert("Referral Rewards", "Invite friends to FitAI. You earn XP, badges, discounts, and free premium months as they join and subscribe.");
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <LinearGradient colors={["#0A1E3D", "#123A6D", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.heroIconButton, pressed && styles.pressed]}>
              <ArrowLeft color="#FFFFFF" size={22} strokeWidth={2.7} />
            </Pressable>
            <LinearGradient colors={["#BDC3C7", "#2C3E50"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tierBadge}>
              <Trophy color="#FFFFFF" size={14} strokeWidth={2.7} />
              <Text style={styles.tierText}>{referralData.tier} Tier</Text>
            </LinearGradient>
            <Pressable accessibilityRole="button" onPress={showHelp} style={({ pressed }) => [styles.heroIconButton, pressed && styles.pressed]}>
              <HelpCircle color="#FFFFFF" size={22} strokeWidth={2.5} />
            </Pressable>
          </View>

          <View style={styles.giftWrap}>
            <View style={styles.giftGlow} />
            <View style={styles.giftIcon}>
              <Gift color="#FFFFFF" size={34} strokeWidth={2.5} />
            </View>
          </View>
          <Text style={styles.heroTitle}>Invite Friends & Earn Rewards</Text>
          <Text style={styles.heroSubtitle}>The more friends you bring to FitAI, the more exclusive benefits you unlock.</Text>
        </LinearGradient>

        <Animated.View style={[styles.progressCard, cardStyle]}>
          <View style={styles.progressHeader}>
            <View>
              <Text style={styles.progressEyebrow}>Referral Progress</Text>
              <Text style={styles.progressTitle}>{referralData.invitedCount} of {referralData.goalCount} invited</Text>
              <Text style={styles.progressSubtitle}>{remainingToGold} more to reach Gold Status</Text>
            </View>
            <View style={styles.levelBadge}>
              <Sparkles color={rewardColors.secondary} size={15} strokeWidth={2.6} />
              <Text style={styles.levelText}>Level {referralData.level}</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progress.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }) }]} />
            {milestoneMarkers.map((marker) => {
              const left = `${Math.min(100, (marker / 25) * 100)}%` as DimensionValue;
              const reached = referralData.invitedCount >= marker;
              return (
                <View key={marker} style={[styles.markerWrap, { left }]}>
                  <View style={[styles.markerDot, reached && styles.markerDotReached]} />
                  <Text style={[styles.markerText, reached && styles.markerTextReached]}>{marker}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.unlockNotice}>
            <Crown color={rewardColors.tertiary} size={18} strokeWidth={2.5} />
            <Text style={styles.unlockText}>Premium unlocked at 10 invites</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.summaryRow, cardStyle]}>
          <SummaryPill label="Invites" value={`${referralData.invitedCount}`} />
          <SummaryPill label="XP Earned" value={`${totalXp}`} />
          <SummaryPill label="Next Goal" value="10" />
        </Animated.View>

        <Animated.View style={cardStyle}>
          <SectionHeader title="Reward Milestones" subtitle="Unlock bigger perks as your circle grows." />
          <View style={styles.milestoneGrid}>
            {referralData.milestones.map((milestone) => (
              <MilestoneCard key={milestone.id} milestone={milestone} />
            ))}
          </View>
        </Animated.View>

        <Animated.View style={[styles.inviteCard, cardStyle]}>
          <SectionHeader title="Invite Methods" subtitle="Share your FitAI link anywhere." compact />
          <View style={styles.linkBox}>
            <View style={styles.linkCopy}>
              <Text style={styles.linkLabel}>Your invite link</Text>
              <Text numberOfLines={1} style={styles.linkText}>{referralData.inviteLink}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={copyInviteLink} style={({ pressed }) => [styles.copyButton, copied && styles.copyButtonActive, pressed && styles.buttonPressed]}>
              {copied ? <Check color="#FFFFFF" size={18} strokeWidth={3} /> : <Copy color="#FFFFFF" size={18} strokeWidth={2.7} />}
            </Pressable>
          </View>

          <Pressable accessibilityRole="button" onPress={() => void shareInvite()} style={({ pressed }) => [styles.shareButton, pressed && styles.buttonPressed]}>
            <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.shareGradient}>
              <Share2 color="#FFFFFF" size={19} strokeWidth={2.6} />
              <Text style={styles.shareText}>Share Invite Link</Text>
            </LinearGradient>
          </Pressable>

          <View style={styles.qrRow}>
            <View style={styles.qrCode}>
              {Array.from({ length: 49 }).map((_, index) => (
                <View key={index} style={[styles.qrCell, shouldFillQrCell(index) && styles.qrCellFilled]} />
              ))}
            </View>
            <View style={styles.qrCopy}>
              <Text style={styles.qrTitle}>QR Code</Text>
              <Text style={styles.qrText}>Let friends scan your code after class, at the gym, or from your story.</Text>
            </View>
          </View>

          <View style={styles.socialGrid}>
            <SocialButton label="WhatsApp" icon={MessageCircle} color="#10B981" onPress={() => void shareInvite("WhatsApp")} />
            <SocialButton label="Instagram" icon={Camera} color="#8B5CF6" onPress={() => void shareInvite("Instagram")} />
            <SocialButton label="Facebook" icon={UsersRound} color="#3B82F6" onPress={() => void shareInvite("Facebook")} />
            <SocialButton label="SMS" icon={Mail} color="#F59E0B" onPress={() => void shareInvite("SMS")} />
          </View>
        </Animated.View>

        <Animated.View style={cardStyle}>
          <SectionHeader title="Referral History" subtitle="Track everyone you have invited." />
          <View style={styles.historyCard}>
            {referralData.referralHistory.map((item, index) => (
              <HistoryRow key={item.id} item={item} last={index === referralData.referralHistory.length - 1} />
            ))}
          </View>
        </Animated.View>

        <View style={styles.bottomNavPreview}>
          <NavPreviewItem label="Home" icon={Star} onPress={() => navigation.navigate("Main", { screen: "Today" })} />
          <NavPreviewItem label="Workouts" icon={Trophy} onPress={() => navigation.navigate("Main", { screen: "Move" })} />
          <NavPreviewItem
            label="Rewards"
            icon={Gift}
            active
            onPress={() => {
              HapticService.selection();
              Alert.alert("Rewards", "You are already viewing your rewards dashboard.");
            }}
          />
          <NavPreviewItem label="Profile" icon={UsersRound} onPress={() => navigation.navigate("Main", { screen: "Profile" })} />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHeader({ title, subtitle, compact }: { title: string; subtitle: string; compact?: boolean }) {
  return (
    <View style={[styles.sectionHeader, compact && styles.sectionHeaderCompact]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionSubtitle}>{subtitle}</Text>
    </View>
  );
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <BlurView intensity={18} tint="light" style={styles.summaryPill}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </BlurView>
  );
}

function MilestoneCard({ milestone }: { milestone: Milestone }) {
  const Icon = milestone.icon;

  return (
    <BlurView intensity={18} tint="light" style={[styles.milestoneCard, milestone.isReached && styles.milestoneReached]}>
      <View style={[styles.milestoneIcon, milestone.isReached ? styles.milestoneIconReached : styles.milestoneIconLocked]}>
        <Icon color={milestone.isReached ? "#FFFFFF" : rewardColors.textSecondary} size={19} strokeWidth={2.6} />
      </View>
      <View style={styles.milestoneCopy}>
        <Text style={styles.milestoneTitle}>{milestone.name}</Text>
        <Text style={styles.milestoneDescription}>{milestone.description}</Text>
      </View>
      <View style={[styles.statusIndicator, milestone.isReached ? styles.statusReached : styles.statusLocked]}>
        {milestone.isReached ? <Check color="#FFFFFF" size={13} strokeWidth={3} /> : <LockKeyhole color={rewardColors.textSecondary} size={13} strokeWidth={2.6} />}
      </View>
    </BlurView>
  );
}

function SocialButton({ label, icon: Icon, color, onPress }: { label: string; icon: typeof MessageCircle; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.socialButton, pressed && styles.pressed]}>
      <View style={[styles.socialIcon, { backgroundColor: `${color}18` }]}>
        <Icon color={color} size={17} strokeWidth={2.6} />
      </View>
      <Text style={styles.socialText}>{label}</Text>
    </Pressable>
  );
}

function HistoryRow({ item, last }: { item: ReferralHistoryItem; last: boolean }) {
  const statusStyle = getStatusStyle(item.status);

  return (
    <View style={[styles.historyRow, last && styles.historyRowLast]}>
      <View style={styles.historyAvatar}>
        <Text style={styles.historyInitials}>{item.initials}</Text>
      </View>
      <View style={styles.historyCopy}>
        <Text style={styles.historyName}>{item.name}</Text>
        <Text style={styles.historyMeta}>{item.date} - {item.badge ?? `${item.xpEarned} XP earned`}</Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: statusStyle.background }]}>
        <Text style={[styles.statusText, { color: statusStyle.color }]}>{item.status}</Text>
      </View>
    </View>
  );
}

function NavPreviewItem({ label, icon: Icon, active, onPress }: { label: string; icon: typeof Star; active?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.navPreviewItem, active && styles.navPreviewItemActive, pressed && styles.pressed]}>
      <Icon color={active ? "#FFFFFF" : rewardColors.textSecondary} size={18} strokeWidth={2.6} />
      <Text style={[styles.navPreviewText, active && styles.navPreviewTextActive]}>{label}</Text>
    </Pressable>
  );
}

function shouldFillQrCell(index: number) {
  return [0, 1, 2, 4, 6, 7, 8, 10, 13, 14, 16, 18, 20, 21, 24, 27, 28, 30, 32, 34, 35, 36, 38, 40, 42, 44, 46, 47, 48].includes(index);
}

function getStatusStyle(status: ReferralStatus) {
  switch (status) {
    case "Subscribed":
      return { color: rewardColors.tertiary, background: "rgba(139,92,246,0.12)" };
    case "Joined":
      return { color: rewardColors.success, background: "rgba(16,185,129,0.12)" };
    default:
      return { color: rewardColors.warning, background: "rgba(245,158,11,0.13)" };
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: rewardColors.background
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 14,
    paddingBottom: 28
  },
  hero: {
    borderRadius: 34,
    padding: 20,
    minHeight: 280,
    overflow: "hidden",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.16,
    shadowRadius: 30,
    elevation: 12
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  heroIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)"
  },
  tierBadge: {
    height: 38,
    borderRadius: 999,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)"
  },
  tierText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900"
  },
  giftWrap: {
    alignSelf: "center",
    marginTop: 22,
    marginBottom: 14
  },
  giftGlow: {
    position: "absolute",
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: "rgba(139,92,246,0.34)",
    left: -8,
    top: -8
  },
  giftIcon: {
    width: 76,
    height: 76,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)"
  },
  heroTitle: {
    color: "#FFFFFF",
    textAlign: "center",
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "rgba(219,234,254,0.82)",
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    marginTop: 8
  },
  progressCard: {
    marginTop: -28,
    marginHorizontal: 8,
    padding: 18,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: rewardColors.border,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 26,
    elevation: 10
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  progressEyebrow: {
    color: rewardColors.textMuted,
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  progressTitle: {
    color: rewardColors.primary,
    fontSize: 20,
    fontWeight: "900",
    marginTop: 3
  },
  progressSubtitle: {
    color: rewardColors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 3
  },
  levelBadge: {
    height: 34,
    borderRadius: 999,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  levelText: {
    color: rewardColors.secondary,
    fontSize: 12,
    fontWeight: "900"
  },
  progressTrack: {
    height: 14,
    borderRadius: 7,
    backgroundColor: "#DCE3EB",
    marginTop: 34,
    marginBottom: 32
  },
  progressFill: {
    height: "100%",
    borderRadius: 7,
    backgroundColor: rewardColors.secondary
  },
  markerWrap: {
    position: "absolute",
    top: -8,
    alignItems: "center",
    transform: [{ translateX: -10 }]
  },
  markerDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 3,
    borderColor: "#CBD5E1"
  },
  markerDotReached: {
    backgroundColor: rewardColors.secondary,
    borderColor: "#BFDBFE"
  },
  markerText: {
    color: rewardColors.textMuted,
    fontSize: 10,
    fontWeight: "900",
    marginTop: 4
  },
  markerTextReached: {
    color: rewardColors.secondary
  },
  unlockNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 18,
    backgroundColor: "rgba(139,92,246,0.1)",
    borderWidth: 1,
    borderColor: "rgba(139,92,246,0.18)"
  },
  unlockText: {
    flex: 1,
    color: rewardColors.primary,
    fontSize: 13,
    fontWeight: "800"
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14
  },
  summaryPill: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 22,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.8)",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  summaryValue: {
    color: rewardColors.primary,
    fontSize: 18,
    fontWeight: "900"
  },
  summaryLabel: {
    color: rewardColors.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 2
  },
  sectionHeader: {
    marginTop: 24,
    marginBottom: 12
  },
  sectionHeaderCompact: {
    marginTop: 0
  },
  sectionTitle: {
    color: rewardColors.primary,
    fontSize: 18,
    fontWeight: "900"
  },
  sectionSubtitle: {
    color: rewardColors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    marginTop: 3
  },
  milestoneGrid: {
    gap: 10
  },
  milestoneCard: {
    overflow: "hidden",
    borderRadius: 24,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  milestoneReached: {
    borderColor: "rgba(16,185,129,0.2)"
  },
  milestoneIcon: {
    width: 42,
    height: 42,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center"
  },
  milestoneIconReached: {
    backgroundColor: rewardColors.success
  },
  milestoneIconLocked: {
    backgroundColor: rewardColors.surfaceSoft
  },
  milestoneCopy: {
    flex: 1,
    minWidth: 0
  },
  milestoneTitle: {
    color: rewardColors.primary,
    fontSize: 14,
    fontWeight: "900"
  },
  milestoneDescription: {
    color: rewardColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    marginTop: 2
  },
  statusIndicator: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  statusReached: {
    backgroundColor: rewardColors.success
  },
  statusLocked: {
    backgroundColor: rewardColors.surfaceSoft
  },
  inviteCard: {
    marginTop: 12,
    padding: 16,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  linkBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 22,
    backgroundColor: rewardColors.surfaceSoft,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)"
  },
  linkCopy: {
    flex: 1,
    minWidth: 0
  },
  linkLabel: {
    color: rewardColors.textMuted,
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  linkText: {
    color: rewardColors.primary,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2
  },
  copyButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: rewardColors.primary
  },
  copyButtonActive: {
    backgroundColor: rewardColors.success
  },
  shareButton: {
    marginTop: 12,
    borderRadius: 22,
    overflow: "hidden"
  },
  shareGradient: {
    minHeight: 52,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9
  },
  shareText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900"
  },
  qrRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 14,
    padding: 12,
    borderRadius: 24,
    backgroundColor: "rgba(240,244,248,0.8)"
  },
  qrCode: {
    width: 94,
    height: 94,
    borderRadius: 20,
    padding: 10,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  qrCell: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: "#E2E8F0"
  },
  qrCellFilled: {
    backgroundColor: rewardColors.primary
  },
  qrCopy: {
    flex: 1
  },
  qrTitle: {
    color: rewardColors.primary,
    fontSize: 15,
    fontWeight: "900"
  },
  qrText: {
    color: rewardColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    marginTop: 3
  },
  socialGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14
  },
  socialButton: {
    flexBasis: "47.5%",
    flexGrow: 1,
    minHeight: 48,
    borderRadius: 20,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  socialIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center"
  },
  socialText: {
    color: rewardColors.primary,
    fontSize: 12,
    fontWeight: "900"
  },
  historyCard: {
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.86)",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.06)"
  },
  historyRowLast: {
    borderBottomWidth: 0
  },
  historyAvatar: {
    width: 42,
    height: 42,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(59,130,246,0.12)"
  },
  historyInitials: {
    color: rewardColors.secondary,
    fontSize: 13,
    fontWeight: "900"
  },
  historyCopy: {
    flex: 1,
    minWidth: 0
  },
  historyName: {
    color: rewardColors.primary,
    fontSize: 14,
    fontWeight: "900"
  },
  historyMeta: {
    color: rewardColors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999
  },
  statusText: {
    fontSize: 11,
    fontWeight: "900"
  },
  bottomNavPreview: {
    marginTop: 20,
    height: 76,
    borderRadius: 28,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.86)",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  navPreviewItem: {
    flex: 1,
    height: 56,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  navPreviewItemActive: {
    backgroundColor: rewardColors.primary
  },
  navPreviewText: {
    color: rewardColors.textSecondary,
    fontSize: 10,
    fontWeight: "900"
  },
  navPreviewTextActive: {
    color: "#FFFFFF"
  },
  bottomSpacer: {
    height: 18
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }]
  },
  buttonPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }]
  }
});
