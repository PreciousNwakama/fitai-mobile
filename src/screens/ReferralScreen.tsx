import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { MaterialIcons } from "@expo/vector-icons";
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
  ScanLine,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  UsersRound,
  X
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, type DimensionValue } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";

import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { buildProfileUrl } from "../services/ProfileLinkService";

type Tier = "Silver" | "Gold" | "Platinum";
type ReferralStatus = "Joined" | "Subscribed" | "Pending";

type Milestone = {
  id: number;
  nameKey: string;
  descriptionKey: string;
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
  badgeKey?: string;
};
type ReferralData = { tier: Tier; invitedCount: number; goalCount: number; level: number; progressPercentage: number; inviteLink: string; milestones: Milestone[]; referralHistory: ReferralHistoryItem[] };

const rewardColors = {
  background: "#F5F0EB",
  surface: "#FFFFFF",
  surfaceSoft: "#F0EBF8",
  primary: "#6B38D4",
  secondary: "#006A61",
  tertiary: "#A855F7",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  textSecondary: "#494454",
  textMuted: "#817B88",
  border: "rgba(255,255,255,0.65)"
};

const emptyReferralData: ReferralData = {
  tier: "Silver" as Tier,
  invitedCount: 0,
  goalCount: 10,
  level: 1,
  progressPercentage: 0,
  inviteLink: "https://peefit.com/download",
  milestones: [
    { id: 1, nameKey: "newFeatures.referral.milestones.xp", descriptionKey: "newFeatures.referral.milestones.xpDesc", icon: Star, isReached: false },
    { id: 2, nameKey: "newFeatures.referral.milestones.badge", descriptionKey: "newFeatures.referral.milestones.badgeDesc", icon: ShieldCheck, isReached: false },
    { id: 3, nameKey: "newFeatures.referral.milestones.discount", descriptionKey: "newFeatures.referral.milestones.discountDesc", icon: BadgePercent, isReached: false },
    { id: 4, nameKey: "newFeatures.referral.milestones.freeMonth", descriptionKey: "newFeatures.referral.milestones.freeMonthDesc", icon: Crown, isReached: false }
  ] satisfies Milestone[],
  referralHistory: [] satisfies ReferralHistoryItem[]
};

const milestoneMarkers = [1, 3, 5, 10, 25];

export function ReferralScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const entrance = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(0)).current;
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const referralData = emptyReferralData;

  const remainingToGold = Math.max(0, referralData.goalCount - referralData.invitedCount);
  const totalXp = useMemo(() => referralData.referralHistory.reduce((sum, item) => sum + item.xpEarned, 0), []);
  const profileCodeLink = useMemo(() => {
    return user?.id ? buildProfileUrl(user.id) : "https://peefit.com";
  }, [user?.id]);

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
  const giftGlowStyle = {
    opacity: glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
    transform: [{ scale: glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] }) }]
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

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(glowPulse, { toValue: 0, duration: 1400, useNativeDriver: true })
      ])
    ).start();
  }, [entrance, glowPulse, progress]);

  if (!fontsLoaded) {
    return <View style={styles.loading}><Text style={styles.loadingText}>Loading rewards...</Text></View>;
  }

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
      title: t("newFeatures.referral.shareTitle"),
      message: t("newFeatures.referral.shareMessage", {
        link: referralData.inviteLink,
        method: method ? t("newFeatures.referral.sharedVia", { method }) : ""
      })
    });
  }

  async function shareProfileCode() {
    HapticService.selection();
    await Share.share({
      title: t("newFeatures.referral.qrCode", { defaultValue: "QR Code" }),
      message: t("newFeatures.referral.shareProfileQrMessage", {
        defaultValue: "Scan or open my Peefit profile to follow me and connect: {{link}}",
        link: profileCodeLink
      })
    });
  }

  function showHelp() {
    HapticService.selection();
    Alert.alert(t("newFeatures.referral.helpTitle"), t("newFeatures.referral.helpText"));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: 142 + insets.bottom }]}>
        <LinearGradient colors={["#6B38D4", "#8B5CF6", "#F97316"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.heroIconButton, pressed && styles.pressed]}>
              <ArrowLeft color="#FFFFFF" size={22} strokeWidth={2.7} />
            </Pressable>
            <LinearGradient colors={["#FBBF24", "#F97316"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tierBadge}>
              <Trophy color="#FFFFFF" size={14} strokeWidth={2.7} />
              <Text style={styles.tierText}>{t("newFeatures.referral.tier", { tier: t("newFeatures.referral.silver") })}</Text>
            </LinearGradient>
            <Pressable accessibilityRole="button" onPress={showHelp} style={({ pressed }) => [styles.heroIconButton, pressed && styles.pressed]}>
              <HelpCircle color="#FFFFFF" size={22} strokeWidth={2.5} />
            </Pressable>
          </View>

          <View style={styles.giftWrap}>
            <Animated.View style={[styles.giftGlow, giftGlowStyle]} />
            <View style={styles.giftIcon}>
              <Gift color="#FFFFFF" size={34} strokeWidth={2.5} />
            </View>
          </View>
          <Text style={styles.heroTitle}>{t("newFeatures.referral.title")}</Text>
          <Text style={styles.heroSubtitle}>{t("newFeatures.referral.subtitle")}</Text>
        </LinearGradient>

        <Animated.View style={[styles.progressCard, cardStyle]}>
          <View style={styles.progressHeader}>
            <View>
              <Text style={styles.progressEyebrow}>{t("newFeatures.referral.progressEyebrow")}</Text>
              <Text style={styles.progressTitle}>{t("newFeatures.referral.invitedProgress", { invited: referralData.invitedCount, goal: referralData.goalCount })}</Text>
              <Text style={styles.progressSubtitle}>{t("newFeatures.referral.remainingToGold", { count: remainingToGold })}</Text>
            </View>
            <View style={styles.levelBadge}>
              <Sparkles color={rewardColors.secondary} size={15} strokeWidth={2.6} />
              <Text style={styles.levelText}>{t("newFeatures.referral.level", { level: referralData.level })}</Text>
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
            <Text style={styles.unlockText}>{t("newFeatures.referral.premiumUnlocked")}</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.summaryRow, cardStyle]}>
          <SummaryPill label={t("newFeatures.referral.summary.invites")} value={`${referralData.invitedCount}`} />
          <SummaryPill label={t("newFeatures.referral.summary.xpEarned")} value={`${totalXp}`} />
          <SummaryPill label={t("newFeatures.referral.summary.nextGoal")} value="10" />
        </Animated.View>

        <Animated.View style={cardStyle}>
          <SectionHeader title={t("newFeatures.referral.rewardMilestones")} subtitle={t("newFeatures.referral.rewardSubtitle")} />
          <View style={styles.milestoneGrid}>
            {referralData.milestones.map((milestone) => (
              <MilestoneCard key={milestone.id} milestone={milestone} />
            ))}
          </View>
        </Animated.View>

        <Animated.View style={[styles.inviteCard, cardStyle]}>
          <SectionHeader title={t("newFeatures.referral.inviteMethods")} subtitle={t("newFeatures.referral.inviteSubtitle")} compact />
          <View style={styles.linkBox}>
            <View style={styles.linkCopy}>
              <Text style={styles.linkLabel}>{t("newFeatures.referral.inviteLinkLabel")}</Text>
              <Text numberOfLines={1} style={styles.linkText}>{referralData.inviteLink}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={copyInviteLink} style={({ pressed }) => [styles.copyButton, copied && styles.copyButtonActive, pressed && styles.buttonPressed]}>
              {copied ? <Check color="#FFFFFF" size={18} strokeWidth={3} /> : <Copy color="#FFFFFF" size={18} strokeWidth={2.7} />}
            </Pressable>
          </View>

          <Pressable accessibilityRole="button" onPress={() => void shareInvite()} style={({ pressed }) => [styles.shareButton, pressed && styles.buttonPressed]}>
            <LinearGradient colors={["#6B38D4", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.shareGradient}>
              <Share2 color="#FFFFFF" size={19} strokeWidth={2.6} />
              <Text style={styles.shareText}>{t("newFeatures.referral.shareInviteLink")}</Text>
            </LinearGradient>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={() => setQrOpen(true)} style={({ pressed }) => [styles.qrRow, pressed && styles.buttonPressed]}>
            <View style={styles.qrCode}>
              <QRCode value={profileCodeLink} size={74} color={rewardColors.primary} backgroundColor="#FFFFFF" />
            </View>
            <View style={styles.qrCopy}>
              <Text style={styles.qrTitle}>{t("newFeatures.referral.qrCode")}</Text>
              <Text style={styles.qrText}>{t("newFeatures.referral.qrText")}</Text>
              <Text style={styles.qrHint}>{t("newFeatures.referral.tapQrToOpen", { defaultValue: "Tap to enlarge or share your profile code." })}</Text>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("ProfileScanner")} style={({ pressed }) => [styles.qrModalPreviewButton, { marginTop: 12 }, pressed && styles.pressed]}><ScanLine color={rewardColors.secondary} size={19} /><Text style={styles.qrModalPreviewText}>Scan a Peefit profile</Text></Pressable>

          <View style={styles.socialGrid}>
            <SocialButton label="WhatsApp" icon={MessageCircle} color="#10B981" onPress={() => void shareInvite("WhatsApp")} />
            <SocialButton label="Instagram" icon={Camera} color="#8B5CF6" onPress={() => void shareInvite("Instagram")} />
            <SocialButton label="Facebook" icon={UsersRound} color="#3B82F6" onPress={() => void shareInvite("Facebook")} />
            <SocialButton label="SMS" icon={Mail} color="#F59E0B" onPress={() => void shareInvite("SMS")} />
          </View>
        </Animated.View>

        <Animated.View style={cardStyle}>
          <SectionHeader title={t("newFeatures.referral.referralHistory")} subtitle={t("newFeatures.referral.referralHistorySubtitle")} />
          <View style={styles.historyCard}>
            {referralData.referralHistory.length ? referralData.referralHistory.map((item, index) => (
              <HistoryRow key={item.id} item={item} last={index === referralData.referralHistory.length - 1} />
            )) : <View style={{ padding: 20 }}><Text style={styles.historyName}>No referrals yet</Text><Text style={styles.historyMeta}>People who join through your invitation will appear here.</Text></View>}
          </View>
        </Animated.View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <View style={[styles.bottomNav, { bottom: Math.max(insets.bottom + 16, 40) }]}>
        {[
          { label: "Today", icon: "today" as const, target: "Today" as const },
          { label: "Fuel", icon: "restaurant" as const, target: "Fuel" as const },
          { label: "Move", icon: "directions-run" as const, target: "Move" as const },
          { label: "HUB", icon: "groups" as const, target: "Community" as const },
          { label: "Me", icon: "person-outline" as const, target: "Profile" as const }
        ].map((tab) => (
          <Pressable
            key={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab.label === "Me" }}
            onPress={() => {
              HapticService.selection();
              navigation.navigate("Main", { screen: tab.target });
            }}
            style={({ pressed }) => [styles.bottomNavItem, tab.label === "Me" && styles.bottomNavItemActive, pressed && styles.buttonPressed]}
          >
            <MaterialIcons name={tab.icon} size={22} color={tab.label === "Me" ? rewardColors.primary : rewardColors.textMuted} />
            <Text style={[styles.bottomNavLabel, tab.label === "Me" && styles.bottomNavLabelActive]}>{tab.label}</Text>
          </Pressable>
        ))}
      </View>

      <Modal transparent visible={qrOpen} animationType="fade" onRequestClose={() => setQrOpen(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={() => setQrOpen(false)} style={styles.qrModalOverlay}>
          <BlurView intensity={26} tint="light" style={styles.qrModalBackdrop}>
            <Pressable onPress={(event) => event.stopPropagation()} style={styles.qrModalCard}>
              <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={() => setQrOpen(false)} style={({ pressed }) => [styles.qrCloseButton, pressed && styles.pressed]}>
                <X color={rewardColors.primary} size={20} strokeWidth={2.7} />
              </Pressable>
              <View style={styles.qrModalCode}>
                <QRCode value={profileCodeLink} size={210} color={rewardColors.primary} backgroundColor="#FFFFFF" />
              </View>
              <Text style={styles.qrModalTitle}>{t("newFeatures.referral.profileQrTitle", { defaultValue: "Your Peefit Profile Code" })}</Text>
              <Text style={styles.qrModalText}>{t("newFeatures.referral.profileQrSubtitle", { defaultValue: "Friends can scan this to open your profile, follow you, and connect inside Peefit." })}</Text>
              <Pressable accessibilityRole="button" onPress={() => void shareProfileCode()} style={({ pressed }) => [styles.qrModalShareButton, pressed && styles.buttonPressed]}>
                <LinearGradient colors={["#6B38D4", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.qrModalShareGradient}>
                  <Share2 color="#FFFFFF" size={18} strokeWidth={2.6} />
                  <Text style={styles.qrModalShareText}>{t("common.share", { defaultValue: "Share" })}</Text>
                </LinearGradient>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setQrOpen(false); navigation.navigate("ProfileScanner"); }} style={({ pressed }) => [styles.qrModalPreviewButton, pressed && styles.pressed]}><ScanLine color={rewardColors.secondary} size={18} /><Text style={styles.qrModalPreviewText}>Scan another profile</Text></Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  HapticService.selection();
                  setQrOpen(false);
                  if (user?.id) navigation.navigate("UserProfile", { userId: user.id });
                }}
                style={({ pressed }) => [styles.qrModalPreviewButton, pressed && styles.pressed]}
              >
                <UsersRound color={rewardColors.secondary} size={18} strokeWidth={2.6} />
                <Text style={styles.qrModalPreviewText}>{t("newFeatures.referral.previewProfile", { defaultValue: "Preview Profile" })}</Text>
              </Pressable>
            </Pressable>
          </BlurView>
        </Pressable>
      </Modal>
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
  const { t } = useTranslation();

  return (
    <BlurView intensity={18} tint="light" style={[styles.milestoneCard, milestone.isReached && styles.milestoneReached]}>
      <View style={[styles.milestoneIcon, milestone.isReached ? styles.milestoneIconReached : styles.milestoneIconLocked]}>
        <Icon color={milestone.isReached ? "#FFFFFF" : rewardColors.textSecondary} size={19} strokeWidth={2.6} />
      </View>
      <View style={styles.milestoneCopy}>
        <Text style={styles.milestoneTitle}>{t(milestone.nameKey)}</Text>
        <Text style={styles.milestoneDescription}>{t(milestone.descriptionKey)}</Text>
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
  const { t } = useTranslation();

  return (
    <View style={[styles.historyRow, last && styles.historyRowLast]}>
      <View style={styles.historyAvatar}>
        <Text style={styles.historyInitials}>{item.initials}</Text>
      </View>
      <View style={styles.historyCopy}>
        <Text style={styles.historyName}>{item.name}</Text>
        <Text style={styles.historyMeta}>{item.date} - {item.badgeKey ? t(item.badgeKey) : t("newFeatures.referral.history.xpEarned", { xp: item.xpEarned })}</Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: statusStyle.background }]}>
        <Text style={[styles.statusText, { color: statusStyle.color }]}>{t(getReferralStatusKey(item.status))}</Text>
      </View>
    </View>
  );
}

function getReferralStatusKey(status: ReferralStatus) {
  switch (status) {
    case "Subscribed":
      return "newFeatures.referral.status.subscribed";
    case "Joined":
      return "newFeatures.referral.status.joined";
    default:
      return "newFeatures.referral.status.pending";
  }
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
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: rewardColors.background
  },
  loadingText: {
    color: rewardColors.primary,
    fontFamily: "BeVietnamPro",
    fontSize: 14,
    fontWeight: "700"
  },
  safeArea: {
    flex: 1,
    backgroundColor: rewardColors.background
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28
  },
  hero: {
    borderRadius: 28,
    padding: 18,
    minHeight: 252,
    overflow: "hidden",
    shadowColor: "#302047",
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
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)"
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
    fontFamily: "BeVietnamProBold",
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
    backgroundColor: "rgba(255,255,255,0.24)",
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
    fontFamily: "ManropeExtraBold",
    fontSize: 27,
    lineHeight: 34,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "rgba(219,234,254,0.82)",
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    fontFamily: "BeVietnamPro",
    fontWeight: "600",
    marginTop: 8
  },
  progressCard: {
    marginTop: -24,
    marginHorizontal: 4,
    padding: 16,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: rewardColors.border,
    shadowColor: "#302047",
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
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  progressTitle: {
    color: rewardColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 20,
    fontWeight: "900",
    marginTop: 3
  },
  progressSubtitle: {
    color: rewardColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 12,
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
    backgroundColor: "#E7F7F1"
  },
  levelText: {
    color: rewardColors.secondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "900"
  },
  progressTrack: {
    height: 14,
    borderRadius: 7,
    backgroundColor: "#EEE9F0",
    marginTop: 34,
    marginBottom: 32
  },
  progressFill: {
    height: "100%",
    borderRadius: 7,
    backgroundColor: rewardColors.primary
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
    backgroundColor: rewardColors.primary,
    borderColor: "#D8C9FF"
  },
  markerText: {
    color: rewardColors.textMuted,
    fontFamily: "BeVietnamProBold",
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
    backgroundColor: "#F1EBFF",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)"
  },
  unlockText: {
    flex: 1,
    color: rewardColors.primary,
    fontFamily: "BeVietnamProBold",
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
    backgroundColor: "rgba(255,255,255,0.85)",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  summaryValue: {
    color: rewardColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 18,
    fontWeight: "900"
  },
  summaryLabel: {
    color: rewardColors.textSecondary,
    fontFamily: "BeVietnamPro",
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
    fontFamily: "ManropeBold",
    fontSize: 18,
    fontWeight: "900"
  },
  sectionSubtitle: {
    color: rewardColors.textSecondary,
    fontFamily: "BeVietnamPro",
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
    backgroundColor: "rgba(255,255,255,0.85)",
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
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "900"
  },
  milestoneDescription: {
    color: rewardColors.textSecondary,
    fontFamily: "BeVietnamPro",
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
    backgroundColor: "rgba(255,255,255,0.85)",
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
    fontFamily: "BeVietnamProBold",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  linkText: {
    color: rewardColors.primary,
    fontFamily: "ManropeBold",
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
    fontFamily: "BeVietnamProBold",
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
    backgroundColor: "#F6F2FA"
  },
  qrCode: {
    width: 94,
    height: 94,
    borderRadius: 20,
    padding: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  qrCopy: {
    flex: 1
  },
  qrTitle: {
    color: rewardColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 15,
    fontWeight: "900"
  },
  qrText: {
    color: rewardColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    marginTop: 3
  },
  qrHint: {
    color: rewardColors.secondary,
    fontFamily: "BeVietnamProBold",
    marginTop: 7,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  qrModalOverlay: {
    flex: 1
  },
  qrModalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
    backgroundColor: "rgba(10,30,61,0.26)"
  },
  qrModalCard: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    padding: 22,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    backgroundColor: "rgba(255,255,255,0.92)",
    shadowColor: rewardColors.primary,
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.18,
    shadowRadius: 34,
    elevation: 10
  },
  qrCloseButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "#F1F5F9"
  },
  qrModalCode: {
    padding: 16,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: rewardColors.border,
    marginTop: 20
  },
  qrModalTitle: {
    color: rewardColors.primary,
    marginTop: 18,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  qrModalText: {
    color: rewardColors.textSecondary,
    marginTop: 8,
    maxWidth: 280,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19
  },
  qrModalShareButton: {
    width: "100%",
    marginTop: 18,
    borderRadius: 22,
    overflow: "hidden"
  },
  qrModalShareGradient: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  qrModalShareText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900"
  },
  qrModalPreviewButton: {
    width: "100%",
    minHeight: 48,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: rewardColors.border
  },
  qrModalPreviewText: {
    color: rewardColors.secondary,
    fontSize: 13,
    fontWeight: "900"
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
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "900"
  },
  historyCard: {
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.85)",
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
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "900"
  },
  historyMeta: {
    color: rewardColors.textSecondary,
    fontFamily: "BeVietnamPro",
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
    fontFamily: "BeVietnamProBold",
    fontSize: 11,
    fontWeight: "900"
  },
  bottomNav: {
    position: "absolute",
    left: 14,
    right: 14,
    height: 80,
    borderRadius: 28,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "rgba(255,255,255,0.90)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.78)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8
  },
  bottomNavItem: {
    width: 60,
    height: 62,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 3
  },
  bottomNavItemActive: {
    backgroundColor: "#EFE8FF"
  },
  bottomNavLabel: {
    color: rewardColors.textMuted,
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "700"
  },
  bottomNavLabelActive: {
    color: rewardColors.primary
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
