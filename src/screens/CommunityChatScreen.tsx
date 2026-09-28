import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import {
  ArrowLeft,
  Camera,
  Check,
  Crown,
  FilePlus2,
  Heart,
  MapPin,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Radio,
  Send,
  ShieldCheck,
  Smile,
  Sparkles
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { usePremium } from "../data/premium";
import { useAuth } from "../data/auth";
import { isUuid, loadDirectMessages, sendDirectMessage, subscribeToThreadMessages, type DirectMessage } from "../services/MessagingService";
import { LocationMessageCard } from "../components/chat/LocationMessageCard";
import { LocationPickerModal } from "../components/chat/LocationPickerModal";
import type { SharedLocation } from "../services/LocationSharingService";

type ChannelId = "general" | "workout" | "nutrition" | "live" | "announcements";
type MessageType = "system" | "creator" | "member";
type MemberGroup = "creator" | "moderators" | "premium";

type Channel = {
  id: ChannelId;
  nameKey: string;
  unread: boolean;
};

type Reaction = {
  labelKey: string;
  count: number;
};

type ChatUser = {
  name: string;
  avatar: string;
  isVerified?: boolean;
};

type ChatReply = {
  id: string;
  user: ChatUser;
  message: string;
  timestamp: string;
  reactions?: Reaction[];
};

type ChatMessage = {
  id: string;
  type: MessageType;
  contentKey?: string;
  user?: ChatUser;
  message?: string;
  messageKey?: string;
  timestamp?: string;
  media?: string;
  reactions?: Reaction[];
  replies?: ChatReply[];
  location?: SharedLocation;
  senderId?: string;
};

type Member = {
  name: string;
  roleKey?: string;
  handle?: string;
  avatar: string;
  isVerified?: boolean;
  isOnline: boolean;
};

const colors = {
  background: "#F6FAFE",
  surface: "#FFFFFF",
  surfaceContainer: "#EAEEF2",
  surfaceContainerLow: "#F0F4F8",
  textPrimary: "#171C1F",
  textSecondary: "#44474E",
  textMuted: "rgba(68,71,78,0.58)",
  primary: "#000515",
  primaryContainer: "#0A1E3D",
  secondary: "#0058BE",
  onPrimary: "#FFFFFF",
  outline: "#C5C6CF",
  unread: "#BA1A1A",
  success: "#0F9F6E"
};

const chatData = {
  membersOnline: 127,
  isSubscribed: false,
  channels: [
    { id: "general", nameKey: "newFeatures.communityChat.channels.general", unread: false },
    { id: "workout", nameKey: "newFeatures.communityChat.channels.workout", unread: false },
    { id: "nutrition", nameKey: "newFeatures.communityChat.channels.nutrition", unread: true },
    { id: "live", nameKey: "newFeatures.communityChat.channels.live", unread: false },
    { id: "announcements", nameKey: "newFeatures.communityChat.channels.announcements", unread: true }
  ] satisfies Channel[],
  messages: [
    {
      id: "date-1",
      type: "system",
      contentKey: "newFeatures.communityChat.dates.aug242024"
    },
    {
      id: "creator-1",
      type: "creator",
      user: {
        name: "Sarah Johnson",
        avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=160&q=85",
        isVerified: true
      },
      messageKey: "newFeatures.communityChat.messages.creatorOne",
      timestamp: "09:12 AM",
      reactions: [{ labelKey: "newFeatures.communityChat.reactions.strong", count: 12 }, { labelKey: "newFeatures.communityChat.reactions.love", count: 8 }]
    },
    {
      id: "member-1",
      type: "member",
      user: {
        name: "Marcus Chen",
        avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85"
      },
      messageKey: "newFeatures.communityChat.messages.memberOne",
      timestamp: "09:15 AM",
      reactions: [{ labelKey: "newFeatures.communityChat.reactions.helpful", count: 5 }],
      replies: [
        {
          id: "reply-1",
          user: {
            name: "Elena Rodriguez",
            avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=85"
          },
          message: "@Marcus yes, it is the updated version with the keto-friendly swaps.",
          timestamp: "09:18 AM",
          reactions: [{ labelKey: "newFeatures.communityChat.reactions.fire", count: 4 }]
        }
      ]
    },
    {
      id: "creator-2",
      type: "creator",
      user: {
        name: "Sarah Johnson",
        avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=160&q=85",
        isVerified: true
      },
      messageKey: "newFeatures.communityChat.messages.creatorTwo",
      timestamp: "09:25 AM",
      media: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85",
      reactions: [{ labelKey: "newFeatures.communityChat.reactions.save", count: 23 }, { labelKey: "newFeatures.communityChat.reactions.love", count: 14 }]
    }
  ] satisfies ChatMessage[],
  members: {
    creator: {
      name: "Sarah Johnson",
      handle: "@sarahfitness",
      avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=160&q=85",
      isVerified: true,
      isOnline: true
    },
    moderators: [
      {
        name: "Jake Dixon",
        roleKey: "newFeatures.communityChat.memberRoles.coach",
        avatar: "https://images.unsplash.com/photo-1568602471122-7832951cc4c5?auto=format&fit=crop&w=160&q=85",
        isOnline: true
      },
      {
        name: "Priya Shah",
        roleKey: "newFeatures.communityChat.memberRoles.nutrition",
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=85",
        isOnline: false
      }
    ],
    premium: [
      {
        name: "Marcus Chen",
        avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85",
        isOnline: true
      },
      {
        name: "Elena Rodriguez",
        avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=85",
        isOnline: true
      },
      {
        name: "Nia Brooks",
        avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=160&q=85",
        isOnline: true
      }
    ]
  }
};

const channelIcons: Record<ChannelId, typeof MessageCircle> = {
  general: MessageCircle,
  workout: Sparkles,
  nutrition: Heart,
  live: Radio,
  announcements: Megaphone
};

export function CommunityChatScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "CommunityChat">>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const initialChannel = route.params?.channelId && isChannel(route.params.channelId) ? route.params.channelId : "general";
  const [activeChannel, setActiveChannel] = useState<ChannelId>(initialChannel);
  const premium = usePremium();
  const isSubscribed = premium.isPremium;
  const [messages, setMessages] = useState<ChatMessage[]>(chatData.messages);
  const [draft, setDraft] = useState("");
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const groupThreadId = route.params?.channelId && isUuid(route.params.channelId) ? route.params.channelId : null;
  const entrance = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);

  const panelStyle = {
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

  const activeChannelName = useMemo(() => t(chatData.channels.find((channel) => channel.id === activeChannel)?.nameKey ?? "newFeatures.communityChat.channels.general"), [activeChannel, t]);

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      tension: 70,
      friction: 10,
      useNativeDriver: true
    }).start();
  }, [entrance]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);

    return () => clearTimeout(timer);
  }, [messages, activeChannel]);

  useEffect(() => {
    if (!groupThreadId || !user?.id) return;
    let mounted = true;
    void loadDirectMessages(groupThreadId).then((rows) => { if (mounted) setMessages(rows.map((row) => mapGroupMessage(row, user.id))); }).catch(() => undefined);
    const unsubscribe = subscribeToThreadMessages(groupThreadId, (row) => {
      if (!mounted) return;
      setMessages((current) => current.some((message) => message.id === row.id) ? current : [...current, mapGroupMessage(row, user.id)]);
    });
    return () => { mounted = false; unsubscribe(); };
  }, [groupThreadId, user?.id]);

  function goBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("DirectMessages");
  }

  function selectChannel(channelId: ChannelId) {
    HapticService.selection();
    setActiveChannel(channelId);
  }

  function toggleSubscribe() {
    HapticService.success();
    navigation.navigate("Pricing");
  }

  function toggleReaction(messageId: string) {
    HapticService.selection();
    setLikedIds((current) => current.includes(messageId) ? current.filter((id) => id !== messageId) : [...current, messageId]);
  }

  async function shareChannel() {
    HapticService.selection();
    await Share.share({
      title: t("newFeatures.communityChat.channelName"),
      message: `${t("newFeatures.communityChat.channelName")} - ${t("newFeatures.communityChat.membersOnline", { count: chatData.membersOnline })}`
    });
  }

  async function sendMessage() {
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }

    HapticService.selection();
    if (groupThreadId && user?.id) {
      try {
        const sent = await sendDirectMessage({ threadId: groupThreadId, senderId: user.id, content: trimmed });
        if (sent) setMessages((current) => current.some((message) => message.id === sent.id) ? current : [...current, mapGroupMessage(sent, user.id)]);
        setDraft("");
        return;
      } catch {
        Alert.alert("Message not sent", "Please check your connection and try again.");
        return;
      }
    }
    setMessages((current) => [
      ...current,
      {
        id: `local-${Date.now()}`,
        type: "member",
        user: {
          name: "You",
          avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=85"
        },
        message: trimmed,
        timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
        reactions: []
      }
    ]);
    setDraft("");
  }

  async function sendLocation(location: SharedLocation) {
    if (groupThreadId && user?.id) {
      try {
        const sent = await sendDirectMessage({ threadId: groupThreadId, senderId: user.id, location });
        if (sent) setMessages((current) => current.some((message) => message.id === sent.id) ? current : [...current, mapGroupMessage(sent, user.id)]);
        return;
      } catch {
        Alert.alert("Location not sent", "Only authorized channel members can share locations here.");
        throw new Error("Location not sent");
      }
    }
    setMessages((current) => [...current, { id: `location-${Date.now()}`, type: "member", user: { name: "You", avatar: "" }, location, message: "", timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) }]);
  }

  function insertComposerToken(token: string) {
    HapticService.selection();
    setDraft((current) => {
      const separator = current.trim().length ? " " : "";
      return `${current}${separator}${token}`;
    });
  }

  function openNewThreadActions() {
    HapticService.selection();
    Alert.alert(t("newFeatures.communityChat.newUpdateTitle"), t("newFeatures.communityChat.newUpdateText"), [
      { text: t("newFeatures.communityChat.photo"), onPress: () => insertComposerToken(t("newFeatures.chatDetail.photoToken")) },
      { text: t("newFeatures.communityChat.question"), onPress: () => insertComposerToken(t("newFeatures.communityChat.questionToken")) },
      { text: t("newFeatures.communityChat.motivation"), onPress: () => insertComposerToken(t("newFeatures.communityChat.motivationToken")) },
      { text: t("common.cancel"), style: "cancel" }
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0} style={styles.keyboardView}>
        <View style={styles.shell}>
          <View style={styles.topBar}>
            <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <ArrowLeft color={colors.primary} size={22} strokeWidth={2.6} />
            </Pressable>
            <View style={styles.titleBlock}>
              <Text numberOfLines={1} style={styles.channelTitle}>{t("newFeatures.communityChat.channelName")}</Text>
              <Text style={styles.onlineText}>{t("newFeatures.communityChat.membersOnline", { count: chatData.membersOnline })}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={shareChannel} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <MoreHorizontal color={colors.primary} size={22} strokeWidth={2.6} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={toggleSubscribe} style={({ pressed }) => [styles.subscribeButton, isSubscribed && styles.subscribeButtonActive, pressed && styles.buttonPressed]}>
              {isSubscribed ? <Check color="#FFFFFF" size={15} strokeWidth={3} /> : null}
              <Text style={[styles.subscribeText, isSubscribed && styles.subscribeTextActive]}>{isSubscribed ? t("newFeatures.communityChat.joined") : t("newFeatures.communityChat.subscribe")}</Text>
            </Pressable>
          </View>

          {!isWide ? <ChannelTabs activeChannel={activeChannel} onSelect={selectChannel} /> : null}

          <Animated.View style={[styles.mainArea, panelStyle]}>
            {isWide ? (
              <BlurView intensity={18} tint="light" style={styles.leftPanel}>
                <Text style={styles.panelTitle}>{t("newFeatures.common.channels")}</Text>
                <ChannelList activeChannel={activeChannel} onSelect={selectChannel} />
              </BlurView>
            ) : null}

            <View style={styles.chatColumn}>
              <View style={styles.chatHeader}>
                <View>
                  <Text style={styles.chatHeading}>{activeChannelName}</Text>
                  <Text style={styles.chatSubheading}>{t("newFeatures.communityChat.chatSubheading")}</Text>
                </View>
                <BlurView intensity={16} tint="light" style={styles.liveStatus}>
                  <View style={styles.onlineDot} />
                  <Text style={styles.liveStatusText}>{t("newFeatures.common.activeNow")}</Text>
                </BlurView>
              </View>

              <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.messageList}>
                {messages.map((message) => (
                  <MessageItem
                    key={message.id}
                    message={message}
                    liked={likedIds.includes(message.id)}
                    onReact={() => toggleReaction(message.id)}
                  />
                ))}
              </ScrollView>
            </View>

            {isWide ? (
              <BlurView intensity={18} tint="light" style={styles.rightPanel}>
                <Text style={styles.panelTitle}>{t("newFeatures.common.members")}</Text>
                <MemberSection title={t("newFeatures.common.creator")} type="creator" members={[chatData.members.creator]} />
                <MemberSection title={t("newFeatures.common.moderators")} type="moderators" members={chatData.members.moderators} />
                <MemberSection title={t("newFeatures.common.premium")} type="premium" members={chatData.members.premium} />
              </BlurView>
            ) : null}
          </Animated.View>

          <View style={styles.composerWrap}>
            <Text style={styles.typingText}>{t("newFeatures.communityChat.typing")}</Text>
            <View style={styles.composer}>
              <View style={styles.attachmentRow}>
                <Pressable accessibilityRole="button" onPress={() => insertComposerToken("[Photo]")} style={({ pressed }) => [styles.attachmentButton, pressed && styles.pressed]}>
                  <Camera color={colors.textSecondary} size={18} strokeWidth={2.5} />
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => insertComposerToken(":)")} style={({ pressed }) => [styles.attachmentButton, pressed && styles.pressed]}>
                  <Smile color={colors.textSecondary} size={18} strokeWidth={2.5} />
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => insertComposerToken("[Attachment]")} style={({ pressed }) => [styles.attachmentButton, pressed && styles.pressed]}>
                  <FilePlus2 color={colors.textSecondary} size={18} strokeWidth={2.5} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Share location" onPress={() => setLocationPickerOpen(true)} style={({ pressed }) => [styles.attachmentButton, pressed && styles.pressed]}>
                  <MapPin color={colors.textSecondary} size={18} strokeWidth={2.5} />
                </Pressable>
              </View>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={t("newFeatures.communityChat.messagePlaceholder", { channel: activeChannelName })}
                placeholderTextColor="rgba(68,71,78,0.48)"
                multiline
                style={styles.input}
                onSubmitEditing={sendMessage}
              />
              <Pressable accessibilityRole="button" onPress={sendMessage} style={({ pressed }) => [styles.sendButton, pressed && styles.buttonPressed, !draft.trim() && styles.sendButtonDisabled]}>
                <Send color="#FFFFFF" size={18} strokeWidth={2.7} />
              </Pressable>
            </View>
          </View>

          {!isWide ? (
            <Pressable accessibilityRole="button" onPress={openNewThreadActions} style={({ pressed }) => [styles.fab, pressed && styles.buttonPressed]}>
              <Plus color="#FFFFFF" size={25} strokeWidth={3} />
            </Pressable>
          ) : null}
        </View>
        <LocationPickerModal visible={locationPickerOpen} onClose={() => setLocationPickerOpen(false)} onSend={sendLocation} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ChannelTabs({ activeChannel, onSelect }: { activeChannel: ChannelId; onSelect: (channelId: ChannelId) => void }) {
  return (
    <View style={styles.mobileChannels}>
      {chatData.channels.map((channel) => (
        <ChannelPill key={channel.id} channel={channel} active={activeChannel === channel.id} onPress={() => onSelect(channel.id)} />
      ))}
    </View>
  );
}

function ChannelList({ activeChannel, onSelect }: { activeChannel: ChannelId; onSelect: (channelId: ChannelId) => void }) {
  return (
    <View style={styles.channelList}>
      {chatData.channels.map((channel) => (
        <ChannelPill key={channel.id} channel={channel} active={activeChannel === channel.id} onPress={() => onSelect(channel.id)} fullWidth />
      ))}
    </View>
  );
}

function ChannelPill({ channel, active, fullWidth, onPress }: { channel: Channel; active: boolean; fullWidth?: boolean; onPress: () => void }) {
  const Icon = channelIcons[channel.id];
  const { t } = useTranslation();

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.channelPill, fullWidth && styles.channelPillFull, active && styles.channelPillActive, pressed && styles.pressed]}>
      <Icon color={active ? "#FFFFFF" : colors.textSecondary} size={13} strokeWidth={2.5} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[styles.channelText, active && styles.channelTextActive]}>{t(channel.nameKey)}</Text>
      {channel.unread ? <View style={[styles.unreadDot, active && styles.unreadDotActive]} /> : null}
    </Pressable>
  );
}

function MessageItem({ message, liked, onReact }: { message: ChatMessage; liked: boolean; onReact: () => void }) {
  const { t } = useTranslation();

  if (message.type === "system") {
    return (
      <View style={styles.dateDivider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dateText}>{message.contentKey ? t(message.contentKey) : ""}</Text>
        <View style={styles.dividerLine} />
      </View>
    );
  }

  const creator = message.type === "creator";
  const avatar = message.user?.avatar;

  return (
    <View style={styles.messageBlock}>
      <View style={styles.messageRow}>
        {avatar ? <Image source={{ uri: avatar }} style={styles.messageAvatar} /> : null}
        <View style={styles.messageBody}>
          <View style={styles.messageMeta}>
            <View style={styles.userNameRow}>
              <Text style={styles.userName}>{message.user?.name}</Text>
              {message.user?.isVerified ? <ShieldCheck color={colors.secondary} size={14} fill="#E8F1FF" strokeWidth={2.5} /> : null}
            </View>
            <Text style={styles.timestamp}>{message.timestamp}</Text>
          </View>
          <View style={[styles.messageBubble, creator ? styles.creatorBubble : styles.memberBubble]}>
            {message.location ? <LocationMessageCard location={message.location} mine={creator} /> : null}
            {message.messageKey || message.message ? <Text style={[styles.messageText, creator && styles.creatorMessageText]}>{message.messageKey ? t(message.messageKey) : message.message}</Text> : null}
            {message.media ? <Image source={{ uri: message.media }} style={styles.mediaImage} /> : null}
          </View>
          <ReactionRow reactions={message.reactions ?? []} liked={liked} onReact={onReact} />
        </View>
      </View>

      {message.replies?.map((reply) => (
        <View key={reply.id} style={styles.replyWrap}>
          <Image source={{ uri: reply.user.avatar }} style={styles.replyAvatar} />
          <View style={styles.replyBody}>
            <View style={styles.messageMeta}>
              <Text style={styles.replyUser}>{reply.user.name}</Text>
              <Text style={styles.timestamp}>{reply.timestamp}</Text>
            </View>
            <Text style={styles.replyText}>{reply.id === "reply-1" ? t("newFeatures.communityChat.messages.replyOne") : reply.message}</Text>
            <ReactionRow reactions={reply.reactions ?? []} compact onReact={() => HapticService.selection()} />
          </View>
        </View>
      ))}
    </View>
  );
}

function ReactionRow({ reactions, liked, compact, onReact }: { reactions: Reaction[]; liked?: boolean; compact?: boolean; onReact: () => void }) {
  const { t } = useTranslation();

  return (
    <View style={[styles.reactionRow, compact && styles.reactionRowCompact]}>
      <Pressable accessibilityRole="button" onPress={onReact} style={({ pressed }) => [styles.reactionPill, liked && styles.reactionPillActive, pressed && styles.pressed]}>
        <Heart color={liked ? colors.unread : colors.textSecondary} fill={liked ? colors.unread : "transparent"} size={13} strokeWidth={2.4} />
        <Text style={[styles.reactionText, liked && styles.reactionTextActive]}>{liked ? t("newFeatures.common.liked") : t("newFeatures.common.like")}</Text>
      </Pressable>
      {reactions.map((reaction) => (
        <View key={`${reaction.labelKey}-${reaction.count}`} style={styles.reactionPill}>
          <Text style={styles.reactionText}>{t(reaction.labelKey)}</Text>
          <Text style={styles.reactionCount}>{reaction.count}</Text>
        </View>
      ))}
    </View>
  );
}

function MemberSection({ title, type, members }: { title: string; type: MemberGroup; members: Member[] }) {
  const { t } = useTranslation();

  return (
    <View style={styles.memberSection}>
      <View style={styles.memberSectionHeader}>
        {type === "creator" ? <Crown color={colors.secondary} size={14} fill="#DCEBFF" /> : type === "moderators" ? <ShieldCheck color={colors.secondary} size={14} /> : <Sparkles color={colors.secondary} size={14} />}
        <Text style={styles.memberSectionTitle}>{title}</Text>
      </View>
      {members.map((member) => (
        <View key={member.name} style={styles.memberRow}>
          <View style={styles.memberAvatarWrap}>
            <Image source={{ uri: member.avatar }} style={styles.memberAvatar} />
            <View style={[styles.statusDot, !member.isOnline && styles.statusDotOffline]} />
          </View>
          <View style={styles.memberCopy}>
            <View style={styles.userNameRow}>
              <Text numberOfLines={1} style={styles.memberName}>{member.name}</Text>
              {member.isVerified ? <ShieldCheck color={colors.secondary} size={12} fill="#E8F1FF" /> : null}
            </View>
            <Text numberOfLines={1} style={styles.memberRole}>{member.handle ?? (member.roleKey ? t(member.roleKey) : member.isOnline ? t("newFeatures.communityChat.online") : t("newFeatures.communityChat.away"))}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function isChannel(value: string): value is ChannelId {
  return chatData.channels.some((channel) => channel.id === value);
}

function mapGroupMessage(message: DirectMessage, userId: string): ChatMessage {
  const mine = message.senderId === userId;
  return {
    id: message.id,
    type: mine ? "creator" : "member",
    senderId: message.senderId,
    user: { name: mine ? "You" : "Peefit member", avatar: "" },
    message: message.content,
    location: message.location,
    timestamp: new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    reactions: []
  };
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  keyboardView: {
    flex: 1
  },
  shell: {
    flex: 1,
    width: "100%",
    maxWidth: 1180,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.62)",
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 6
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.68)"
  },
  titleBlock: {
    flex: 1,
    minWidth: 0
  },
  channelTitle: {
    color: colors.primary,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "900"
  },
  onlineText: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700"
  },
  subscribeButton: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary
  },
  subscribeButtonActive: {
    backgroundColor: colors.success,
    borderColor: colors.success
  },
  subscribeText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: "900"
  },
  subscribeTextActive: {
    color: "#FFFFFF"
  },
  mobileChannels: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 12,
    paddingBottom: 9,
    paddingHorizontal: 2
  },
  mainArea: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 0
  },
  leftPanel: {
    width: 206,
    overflow: "hidden",
    borderRadius: 26,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.68)",
    backgroundColor: "rgba(255,255,255,0.75)"
  },
  rightPanel: {
    width: 242,
    overflow: "hidden",
    borderRadius: 26,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.68)",
    backgroundColor: "rgba(255,255,255,0.75)"
  },
  panelTitle: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 12
  },
  channelList: {
    gap: 8
  },
  channelPill: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    flexGrow: 1,
    flexBasis: "30%",
    maxWidth: "48%",
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.72)"
  },
  channelPillFull: {
    width: "100%"
  },
  channelPillActive: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer
  },
  channelText: {
    color: colors.textSecondary,
    flexShrink: 1,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "900"
  },
  channelTextActive: {
    color: "#FFFFFF"
  },
  unreadDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.unread
  },
  unreadDotActive: {
    backgroundColor: "#FFB4AB"
  },
  chatColumn: {
    flex: 1,
    minWidth: 0,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.65)",
    backgroundColor: "rgba(255,255,255,0.7)"
  },
  chatHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(197,198,207,0.55)",
    backgroundColor: "rgba(255,255,255,0.78)"
  },
  chatHeading: {
    color: colors.primary,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "900"
  },
  chatSubheading: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    marginTop: 2
  },
  liveStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.62)"
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success
  },
  liveStatusText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "900"
  },
  messageList: {
    gap: 16,
    padding: 14,
    paddingBottom: 18
  },
  dateDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 2
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(197,198,207,0.68)"
  },
  dateText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "900"
  },
  messageBlock: {
    gap: 9
  },
  messageRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10
  },
  messageAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceContainer
  },
  messageBody: {
    flex: 1,
    minWidth: 0
  },
  messageMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 5
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minWidth: 0
  },
  userName: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "900"
  },
  timestamp: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700"
  },
  messageBubble: {
    borderRadius: 20,
    padding: 14,
    borderWidth: 1
  },
  creatorBubble: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer
  },
  memberBubble: {
    backgroundColor: colors.surface,
    borderColor: "rgba(197,198,207,0.72)"
  },
  messageText: {
    color: colors.textPrimary,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600"
  },
  creatorMessageText: {
    color: "#FFFFFF"
  },
  mediaImage: {
    width: "100%",
    height: 170,
    borderRadius: 18,
    marginTop: 12,
    backgroundColor: colors.surfaceContainerLow
  },
  reactionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 8
  },
  reactionRowCompact: {
    marginTop: 7
  },
  reactionPill: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.72)",
    backgroundColor: "rgba(255,255,255,0.78)"
  },
  reactionPillActive: {
    borderColor: "rgba(186,26,26,0.24)",
    backgroundColor: "rgba(186,26,26,0.08)"
  },
  reactionText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "900"
  },
  reactionTextActive: {
    color: colors.unread
  },
  reactionCount: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "900"
  },
  replyWrap: {
    marginLeft: 49,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: "rgba(0,88,190,0.22)",
    flexDirection: "row",
    gap: 9
  },
  replyAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceContainer
  },
  replyBody: {
    flex: 1,
    padding: 11,
    borderRadius: 16,
    backgroundColor: "rgba(234,238,242,0.72)",
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.58)"
  },
  replyUser: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900"
  },
  replyText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600"
  },
  memberSection: {
    gap: 9,
    marginBottom: 18
  },
  memberSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  memberSectionTitle: {
    color: colors.textSecondary,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontWeight: "900"
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingVertical: 4
  },
  memberAvatarWrap: {
    position: "relative"
  },
  memberAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceContainer
  },
  statusDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: "#FFFFFF"
  },
  statusDotOffline: {
    backgroundColor: "#94A3B8"
  },
  memberCopy: {
    flex: 1,
    minWidth: 0
  },
  memberName: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900"
  },
  memberRole: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 1
  },
  composerWrap: {
    paddingTop: 10
  },
  typingText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 6,
    paddingHorizontal: 8
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 8,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.7)",
    backgroundColor: "rgba(255,255,255,0.88)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 8
  },
  attachmentRow: {
    flexDirection: "row",
    gap: 5,
    paddingBottom: 2
  },
  attachmentButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceContainerLow
  },
  input: {
    flex: 1,
    maxHeight: 96,
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: Platform.OS === "ios" ? 10 : 7,
    color: colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700"
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary
  },
  sendButtonDisabled: {
    opacity: 0.48
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 94,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
    shadowColor: "#0058BE",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 12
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
