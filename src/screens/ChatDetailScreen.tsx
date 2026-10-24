import {GroupNoticeBanner} from "../components/chat/GroupNoticeBanner";
import {MessageSenderAvatar} from "../components/chat/MessageSenderAvatar";
import {chatSenderIdentity} from "../utils/chatSenderIdentity";
import {useProfile} from "../data/profile";
import {StoryReplyQuote} from "../components/chat/StoryReplyQuote";
import { chatSendErrorKey } from "../utils/chatSendError";
import { chatRelease } from "../config/chatRelease";
import { ProfileAvatar } from "../components/ProfileAvatar";
import {claimGroupAccessNotice} from "../services/GroupManagementService";
import {useGroupManagement} from "../data/useGroupManagement";
import { chatPalette } from "../theme/chatPalette";
import { localChatInbox } from "../data/localChatInbox";
import { moveLegacyChatOutbox, resolveChatDestination } from "../utils/chatDestination";
import { chatSendFailure } from "../utils/chatSendError";
import { chatHeaderStatus } from "../utils/chatHeaderStatus";
import { applyBulkMessageAction } from "../utils/chatBulkActions";
import { requestErrorMessage } from "../utils/requestError";
import { ForwardMessagePicker } from "../components/chat/ForwardMessagePicker";
import { resolveChatAttachment } from "../services/ChatAttachmentSource";
import { ChatVoiceComposer, ChatVoicePlayer } from "../components/chat/ChatVoice";
import { useReliableConversation } from "../data/useReliableConversation";
import { useChatDraft } from "../data/useChatDraft";
import { compareMessages, concealRecalledMessage } from "../data/chatReliability";
import { chatT, chatDate, chatTime, chatLocale, chatMessageText, chatNumber } from "../utils/chatLocalization";
import { ChatModal, ChatReturnFocus } from "../components/chat/ChatModal";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { scheduleChatReminder } from "../services/MessageReminderService";
import { MessageReminderPicker } from "../components/chat/MessageReminderPicker";
import * as Speech from "expo-speech";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { LinearGradient } from "expo-linear-gradient";
import { AlertCircle, Check, CheckCheck, Clock, Bell, Camera, CheckSquare, ChevronLeft, Copy, CornerUpLeft, Languages, MapPin, MoreHorizontal, Paperclip, Play, RefreshCw, RotateCcw, Send, Share2, Trash2, Video, Volume2, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ActivityIndicator, Alert, BackHandler, Modal, Keyboard, Image, AccessibilityInfo, KeyboardAvoidingView, Platform, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { languageOptions } from "../i18n";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { useAuth } from "../data/auth";
import { clearThreadForUser, deleteDirectMessage, createMessageId, loadChatThread, getOrCreateDirectThread, isUuid, loadPublicChatProfile, recallDirectMessage, updateThreadState, type DirectMessage } from "../services/MessagingService";
import { useGroupConversation } from "../data/useGroupConversation";
import { useGroupPersonalSettings } from "../data/useGroupPersonalSettings";
import { groupBackgroundColors } from "../services/GroupPersonalService";
import { LocationMessageCard } from "../components/chat/LocationMessageCard";
import { LocationPickerModal } from "../components/chat/LocationPickerModal";
import type { SharedLocation } from "../services/LocationSharingService";
import { supabase } from "../lib/supabase";
import { getFruitEmoji } from "../utils/avatar";
import { VideoThumbnailPreview } from "../components/VideoThumbnailPreview";
import type { CommunityPost } from "../data/community";

type ChatMessage = {
  senderId?: string;
  id: string;
  sender: "me" | "them";
  text: string;
  textKey?: string;
  timestamp: string;
  attachments?: ChatAttachment[];
  location?: SharedLocation;
  createdAt?: string;
  recalled?: boolean;
  voiceUri?: string;
  transfer?: import("../data/chatReliability").SendProgress;
  diagnostic?: {code?:string;status?:number;stage?:string};
  delivery?: "pending" | "sending" | "failed";
  failure?: "connection" | "session" | "unavailable" | "unknown";
  readAt?: string;
  replyToId?: string;
  storyReplyId?: string;
  sharedPostId?: string;
  sharedPost?: CommunityPost;
};

type ChatAttachment = {
  id: string;
  type: "image" | "video" | "file";
  uri?: string;
  label: string;
  labelKey?: "photo" | "video" | "attachment";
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
    { id: "1", sender: "them", text: t("newFeatures.chatDetail.starter.one"), textKey: "newFeatures.chatDetail.starter.one", createdAt: new Date(new Date().setHours(9, 42, 0, 0)).toISOString(), timestamp: chatTime(new Date(new Date().setHours(9, 42, 0, 0))) },
    { id: "2", sender: "me", text: t("newFeatures.chatDetail.starter.two"), textKey: "newFeatures.chatDetail.starter.two", createdAt: new Date(new Date().setHours(9, 43, 0, 0)).toISOString(), timestamp: chatTime(new Date(new Date().setHours(9, 43, 0, 0))) },
    { id: "3", sender: "them", text: t("newFeatures.chatDetail.starter.three"), textKey: "newFeatures.chatDetail.starter.three", createdAt: new Date(new Date().setHours(9, 44, 0, 0)).toISOString(), timestamp: chatTime(new Date(new Date().setHours(9, 44, 0, 0))) }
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
  const screenFocusRef = useRef<View>(null);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ChatDetail">>();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const {profile:ownProfile}=useProfile();
  const threadId = route.params?.threadId ?? route.params?.recipientUserId ?? "sarah-fit";
  const metadataScope=JSON.stringify([user?.id,threadId]);
  const [threadMetadata,setThreadMetadata]=useState<{scope:string;group:boolean;recipientId?:string}>({scope:"",group:false});
  const recipientUserId = (threadMetadata.scope === metadataScope ? threadMetadata.recipientId : undefined) ?? route.params?.recipientUserId;
  const isGroup = route.params?.threadType === "group" || threadMetadata.scope === metadataScope && threadMetadata.group;
  const profile = profileLookup[threadId];
  const fallbackRecipient: { name: string; role: string; avatar?: string } = profile ? { ...profile, role: getRecipientRole(t, threadId, profile.role) } : {
    name: route.params?.recipientName ?? t("newFeatures.chatDetail.defaultName"),
    role: t("newFeatures.chatDetail.defaultRole"),
    avatar: undefined
  };
  const recipientIdentityScope=JSON.stringify([user?.id,threadId,recipientUserId]);
  const [loadedRecipient,setLoadedRecipient]=useState<{scope:string;value:typeof fallbackRecipient}>({scope:"",value:fallbackRecipient});
  const recipient=loadedRecipient.scope===recipientIdentityScope?loadedRecipient.value:fallbackRecipient;
  const remoteEnabled = Boolean(user?.id && (isUuid(threadId) || recipientUserId && isUuid(recipientUserId)));
  const scope = JSON.stringify([user?.id,threadId,route.params?.recipientUserId]);
  const [resolution,setResolution] = useState<{owner:string;id:string|null}>({owner:scope,id:null});
  const resolvedThreadId = resolution.owner===scope?resolution.id:null;
  const setResolvedThreadId = (id:string|null) => setResolution({owner:scope,id});
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [resolveError, setResolveError] = useState<false | ReturnType<typeof chatSendFailure>>(false);
  const reliable = useReliableConversation(remoteEnabled ? resolvedThreadId : null, user?.id, {otherUserId:recipientUserId,threadType:isGroup?"group":"private",title:isGroup?route.params?.recipientName:recipient.name,avatarUrl:recipient.avatar});
  const {group, identities:groupIdentities} = useGroupConversation(threadId,user?.id,isGroup && isUuid(threadId),reliable.snapshot.messages.map(message=>message.senderId));
  const {background:groupBackground,settings:groupPersonal}=useGroupPersonalSettings(threadId,isGroup&&isUuid(threadId));
  const groupManagement=useGroupManagement(threadId,isGroup&&isUuid(threadId));
  const showGroupMembers = () => navigation.navigate("GroupInfo", {threadId});
  useEffect(()=>{if(reliable.snapshot.accessRevoked){if(user?.id&&claimGroupAccessNotice(user.id,threadId))Alert.alert(chatT("groupAccessLost"),chatT("groupDraftDiscarded"));navigation.popTo("DirectMessages");}},[reliable.snapshot.accessRevoked]);
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>(() => []);
  const [translated, setTranslated] = useState<Record<string,string>>({});
  const messages: ChatMessage[] = remoteEnabled ? [
    ...reliable.snapshot.messages.map(row => ({ ...mapRemoteMessage(row, user!.id), ...(!row.recalledAt && translated[row.id] ? {text:translated[row.id]} : {}) })),
    ...reliable.snapshot.pending.map(row => ({ id: row.clientMessageId, sender: "me" as const, text: row.content ?? "", createdAt: row.createdAt, timestamp: chatTime(row.createdAt), delivery: row.status, failure: row.failure, diagnostic:row.diagnostic, transfer:row.transfer, storyReplyId:row.storyReplyId, location: row.location, voiceUri: row.mediaType === "voice" ? row.mediaLocalUri : undefined, attachments: row.localAttachments?.length ? row.localAttachments.map((item,index)=>({...item,id:`${row.clientMessageId}-${index}`,label:chatT("attachment")})) : row.mediaLocalUri && row.mediaType !== "voice" ? [{id:row.clientMessageId,type:row.mediaType === "video" ? "video" as const : "image" as const,uri:row.mediaLocalUri,label:chatT("attachment")}] : undefined }))
  ].sort((a,b)=>compareMessages({id:a.id,createdAt:a.createdAt??""},{id:b.id,createdAt:b.createdAt??""})) : localMessages;
  const setMessages: Dispatch<SetStateAction<ChatMessage[]>> = update => { if (remoteEnabled) void reliable.controller?.sync(); else setLocalMessages(update); };
  const seenMessages = useRef(new Set<string>());
  const announcementsReady = useRef(false);
  const announcementsSince = useRef(Date.now());
  useEffect(() => {
    const latest = messages.at(-1);
    if (announcementsReady.current && latest && !latest.delivery && !seenMessages.current.has(latest.id) && (!latest.createdAt || Date.parse(latest.createdAt) >= announcementsSince.current)) AccessibilityInfo.announceForAccessibility(latest.sender === "me" ? chatT("messageSent") : chatT("newMessageFrom", {name:recipient.name,message:latest.text||chatT(latest.voiceUri?"voiceMessage":"attachment")}));
    messages.filter(message=>!message.delivery).forEach((message) => seenMessages.current.add(message.id));
    announcementsReady.current = true;
  }, [messages, recipient.name]);
  const [draft, setDraft, draftError, draftReady] = useChatDraft(`peefit:chat-draft:${user?.id ?? "demo"}:${threadId}`);
  useEffect(() => {
    if (!user?.id || !resolvedThreadId || !remoteEnabled || !draftReady || reliable.snapshot.accessRevoked) return;
    const last = reliable.snapshot.messages.at(-1);
    const thread = { id:resolvedThreadId, otherUserId:recipientUserId??"", threadType:isGroup?"group" as const:"private" as const,
      title:isGroup ? group?.title ?? route.params?.recipientName : recipient.name,
      avatarUrl:isGroup ? undefined : recipient.avatar,
      lastMessage:last?.content || undefined, lastMessageAt:last?.createdAt ?? new Date().toISOString(), unread:0,
      archived:reliable.snapshot.state?.archived??false, muted:reliable.snapshot.state?.muted??false, pinned:reliable.snapshot.state?.pinned??false, markedUnread:reliable.snapshot.state?.markedUnread??false,
      clearedBefore:reliable.snapshot.state?.clearedBefore, deletedAt:reliable.snapshot.state?.deletedAt };
    void localChatInbox.update(user.id,thread,{draft,draftAt:new Date().toISOString()}).catch(()=>undefined);
  },[user?.id,resolvedThreadId,remoteEnabled,draftReady,draft,recipientUserId,isGroup,recipient.name,recipient.avatar,group?.title,route.params?.recipientName]);
  const [attachmentDrawer, setAttachmentDrawer] = useState(false);
  const [recordingActive, setVoiceActive] = useState(false);
  const voiceActive = chatRelease.voiceRecording && recordingActive;
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setMenuOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [menuOpen]);
  const [muted, setMuted] = useState(false);
  const clearingRef = useRef(false);
  const sendingRef = useRef(false);
  const [sending, setSending] = useState(false);
  const messageScrollRef = useRef<ScrollView>(null);
  const messageOffsets = useRef(new Map<string, number>());

  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [activeMedia, setActiveMedia] = useState<ChatAttachment | null>(null);
  const [activeMessage, setActiveMessage] = useState<ChatMessage | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const bulkActionRef = useRef(false);
  const [bulkBusy,setBulkBusy] = useState(false);
  const currentScopeRef = useRef(scope);currentScopeRef.current = scope;
  useEffect(()=>{setBulkBusy(false);},[scope]);
  useEffect(() => { if (selectedIds.length) AccessibilityInfo.announceForAccessibility(chatT("selected", {count:selectedIds.length})); }, [selectedIds.length, i18n.language]);
  useEffect(() => { if (replyingTo) AccessibilityInfo.announceForAccessibility(chatT("replyingTo", {message:chatMessageText(replyingTo)||chatT("attachment")})); }, [replyingTo?.id, i18n.language]);
  const [translationMessage, setTranslationMessage] = useState<ChatMessage | null>(null);
  const [forwardIds,setForwardIds] = useState<string[]>([]);
  useEffect(()=>setForwardIds([]),[scope]);
  const [reminderMessage, setReminderMessage] = useState<ChatMessage | null>(null);
  useEffect(() => {
    const recalledIds = new Set(messages.filter(message => message.recalled).map(message => message.id));
    if (!recalledIds.size) return;
    if (activeMessage && recalledIds.has(activeMessage.id)) setActiveMessage(null);
    if (translationMessage && recalledIds.has(translationMessage.id)) setTranslationMessage(null);
    if (reminderMessage && recalledIds.has(reminderMessage.id)) setReminderMessage(null);
    if (replyingTo && recalledIds.has(replyingTo.id) && !replyingTo.recalled) setReplyingTo(concealRecalledMessage({...replyingTo,recalled:true}));
    if (activeMedia && [...recalledIds].some(id => activeMedia.id.startsWith(`${id}-`))) setActiveMedia(null);
  }, [reliable.snapshot.messages, localMessages]);
  const [reminderAt, setReminderAt] = useState(() => new Date(Date.now() + 60 * 60 * 1000));
  const reminderSavingRef = useRef(false);
  const [reminderBusy,setReminderBusy] = useState(false);
  useEffect(()=>{setReminderMessage(null);setReminderBusy(false);},[scope]);
  async function saveMessageReminder(){
    if(reminderSavingRef.current||!reminderMessage||!user?.id||!resolvedThreadId)return;
    const owner=scope;
    reminderSavingRef.current=true;setReminderBusy(true);
    try{
      await scheduleChatReminder({userId:user.id,threadId:resolvedThreadId,messageId:reminderMessage.id,remindAt:reminderAt.toISOString()});
      if(currentScopeRef.current===owner){setReminderMessage(null);Alert.alert(chatT("reminderSet"),chatT("reminderSetBody"));}
    }catch(error){
      if(currentScopeRef.current!==owner)return;
      const reason=(error as {reason?:string}).reason;
      Alert.alert(chatT("setReminder"),chatT(reason==="permission"?"notificationsOffBody":reason==="past"?"reminderFuture":"reminderSaveError"),reason==="permission"?[{text:chatT("voiceSettings"),onPress:()=>void Linking.openSettings().catch(()=>undefined)},{text:chatT("cancel"),style:"cancel"}]:undefined);
    }finally{reminderSavingRef.current=false;if(currentScopeRef.current===owner)setReminderBusy(false);}
  }

  useFocusEffect(useCallback(() => {
    if (!recipientUserId) return;
    let active=true;
    void loadPublicChatProfile(recipientUserId).then((live) => {
      if (active && live) setLoadedRecipient({scope:recipientIdentityScope,value:{ name: live.name, role: live.handle || t("newFeatures.chatDetail.defaultRole"), avatar: live.avatarUrl }});
    }).catch(()=>undefined);
    return()=>{active=false;};
  }, [recipientUserId,user?.id,recipientIdentityScope]));

  useEffect(() => {
    if (!remoteEnabled || !user?.id) return;
    let active = true;
    setResolveError(false);
    setResolvedThreadId(null);
    void resolveChatDestination(user.id, threadId, route.params?.recipientUserId, route.params?.threadType === "group", {
      load: async (id, actor) => {
        const verified = await loadChatThread(id, actor);
        try { await AsyncStorage.setItem(`peefit:chat-destination:v1:${actor}:${id}`,JSON.stringify(verified)); } catch { /* Cache is optional. */ }
        return verified;
      },
      cached: async (id, actor) => {
        try {
          const saved = JSON.parse(await AsyncStorage.getItem(`peefit:chat-destination:v1:${actor}:${id}`) ?? "null");
          return saved && typeof saved.group === "boolean" && (saved.group || isUuid(saved.recipientId ?? "")) ? saved : undefined;
        } catch { return undefined; }
      },
      profile: loadPublicChatProfile, create: getOrCreateDirectThread
    }).then(async value => {
      if (!active) return;
      if (!value.group && value.recipientId && value.id !== threadId) {
        await moveLegacyChatOutbox(AsyncStorage, user.id, threadId, value.id, value.recipientId);
        if (!active) return;
        await localChatInbox.forget(user.id, threadId);
      }
      if (active) { setThreadMetadata({scope:metadataScope,...value}); setResolvedThreadId(value.id); setResolveError(false); }
    }).catch(error => { if (active) { setResolveError(chatSendFailure(error)); console.warn("Chat destination failed", (error as {code?:string}).code ?? "unclassified"); } });
    return () => { active = false; };
  }, [connectionAttempt, threadId, route.params?.recipientUserId, route.params?.threadType, remoteEnabled, user?.id]);
  useEffect(() => { if (reliable.snapshot.state) setMuted(reliable.snapshot.state.muted); }, [reliable.snapshot.state]);
  const messageContentHeight = useRef(0);
  const messageScrollY = useRef(0);
  const messageViewportHeight = useRef(0);
  const prependSnapshot = useRef<{height:number;y:number} | undefined>(undefined);
  const shouldScrollLatest = useRef(true);
  const olderWasLoading = useRef(false);
  useEffect(() => {
    if (olderWasLoading.current && !reliable.snapshot.loadingOlder && reliable.snapshot.error === "older") prependSnapshot.current = undefined;
    olderWasLoading.current = reliable.snapshot.loadingOlder;
  }, [reliable.snapshot.loadingOlder, reliable.snapshot.error]);
  useEffect(() => {
    setPendingAttachments([]); setReplyingTo(null); setSelectedIds([]); setTranslated({});
    seenMessages.current.clear(); announcementsReady.current = false; shouldScrollLatest.current = true;
  }, [user?.id, resolvedThreadId]);
  const retryConversationLoad = () => { if (reliable.snapshot.error === "read") reliable.controller?.retryReadStatus(); else if (reliable.snapshot.error === "older") void reliable.controller?.loadOlder(); else if (reliable.controller) void reliable.controller.sync(); else setConnectionAttempt(value=>value+1); };
  const loadOlder = () => { prependSnapshot.current = {height:messageContentHeight.current,y:messageScrollY.current}; void reliable.controller?.loadOlder(); };
  const statusBusy = reliable.snapshot.loading || reliable.snapshot.loadingOlder || remoteEnabled && !resolvedThreadId && !resolveError;
  const errorKey = chatHeaderStatus(reliable.snapshot, resolveError, draftError, remoteEnabled && !resolvedThreadId && !resolveError);
  useEffect(() => { if (errorKey) AccessibilityInfo.announceForAccessibility(chatT(errorKey)); }, [errorKey, i18n.language]);

  const recipientDisplayName = isGroup ? group?.title ?? route.params?.recipientName ?? chatT("group") : recipient.name;
  const groupedDate = chatDate(new Date(), { month: "short", day: "numeric" });
  useEffect(() => {
    const target = route.params?.focusMessageId;
    if(!target||!reliable.controller)return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>|undefined;
    void reliable.controller.ensureVisible(target).then(found=>{
      if(!active)return;
      if(!found){if(!reliable.controller?.getSnapshot().error)Alert.alert(chatT("noMatches"),chatT("messageUnavailable"));return;}
      setSelectedIds([target]);shouldScrollLatest.current=false;
      timer=setTimeout(()=>messageScrollRef.current?.scrollTo({y:Math.max(0,(messageOffsets.current.get(target)??0)-80),animated:true}),180);
    }).catch(()=>{if(active)Alert.alert(chatT("loadError"),chatT("connectionError"));});
    return()=>{active=false;if(timer)clearTimeout(timer);};
  },[route.params?.focusMessageId,reliable.controller]);

  const outgoingAttempt = useRef<{signature:string;id:string}|undefined>(undefined);
  async function sendMessage() {
    if (sendingRef.current) return;
    if (!remoteEnabled) { Alert.alert(chatT("chatUnavailable"),chatT("tryAgain")); return; }
    const text = draft.trim();
    if (!text && !pendingAttachments.length) {
      return;
    }

    sendingRef.current = true;
    setSending(true);
    HapticService.selection();
    if (remoteEnabled) {
      if (!resolvedThreadId || !user?.id || (!isGroup && !recipientUserId) || !reliable.controller) {
        setSending(false); sendingRef.current = false; setResolveError("unavailable"); return;
      }
      try {
        const attachments = [...pendingAttachments];
        const originalDraft = draft;
        const signature=JSON.stringify([scope,text,attachments.map(item=>[item.type,item.uri]),replyingTo?.id]);
        if(outgoingAttempt.current?.signature!==signature)outgoingAttempt.current={signature,id:createMessageId()};
        const messageId=outgoingAttempt.current.id;
        if (attachments.length) {
          if (attachments.some(item=>!item.uri)) throw new Error("Attachment unavailable");
          await reliable.controller.enqueue({clientMessageId:messageId,threadId:resolvedThreadId,senderId:user.id,receiverId:recipientUserId,content:text,localAttachments:attachments.map(item=>({type:item.type,uri:item.uri!})),replyToId:replyingTo?.id});
          setPendingAttachments(current => current.filter(item => !attachments.some(sent=>sent.id===item.id)));
        } else await reliable.controller.enqueue({clientMessageId:messageId,threadId:resolvedThreadId,senderId:user.id,receiverId:recipientUserId,content:text,replyToId:replyingTo?.id});
        setDraft(current => current === originalDraft ? "" : current);
        outgoingAttempt.current=undefined;
        setReplyingTo(null); shouldScrollLatest.current = true;
      } catch (error) { Alert.alert(chatT("sendFailed"), chatT(chatSendErrorKey(error))); }
      finally { sendingRef.current = false; setSending(false); }
      return;
    }
    const nextMessage: ChatMessage = {
      id: `${Date.now()}`,
      sender: "me",
      text: text || chatT("sentAttachment"),
      attachments: pendingAttachments,
      timestamp: chatTime(new Date()),
      replyToId: replyingTo?.id
    };
    setMessages((current) => [...current, nextMessage]);
    setDraft("");
    setPendingAttachments([]);
    setReplyingTo(null);
    sendingRef.current = false;
    setSending(false);
  }

  function showFailedMessage(message: ChatMessage) {
    const body = chatT(chatSendErrorKey({...message.diagnostic,code:message.diagnostic?.code,status:message.failure === "session" ? 401 : message.failure === "unavailable" ? 403 : message.diagnostic?.status}));
    Alert.alert(chatT("sendFailed"),`${body}${message.diagnostic?.code||message.diagnostic?.status ? ` (${message.diagnostic.code??message.diagnostic.status})` : ""}`,[
      {text:chatT("retry"),onPress:()=>void reliable.controller?.retryPending()},
      {text:chatT("discardPending"),style:"destructive",onPress:()=>void reliable.controller?.discard(message.id).catch(()=>Alert.alert(chatT("updateFailed"),chatT("cacheError")))},
      {text:chatT("cancel"),style:"cancel"}
    ]);
  }
  async function runMessageAction(action: MessageAction) {
    const message = activeMessage;
    if (!message) return;
    setActiveMessage(null);
    if (messages.find(item => item.id === message.id)?.recalled && !["delete", "select"].includes(action)) return;
    try {
    if (action === "copy") await Clipboard.setStringAsync(message.text);
    if (action === "reply") setReplyingTo(message);
    if (action === "select") setSelectedIds([message.id]);
    if (action === "delete") {
      await deleteDirectMessage(message.id);
      setMessages((items) => items.filter((item) => item.id !== message.id));
    }
    if (action === "recall") {
      const recalled = await recallDirectMessage(message.id);
      if (!recalled) Alert.alert(chatT("recallExpired"), chatT("recallExpiredBody"));
      else {
        reliable.controller?.applyConfirmedAction(message.id, "recall");
        setMessages((items) => items.map((item) => item.id === message.id ? concealRecalledMessage({ ...item, recalled: true }) : item));
      }
    }
    if (action === "remind") { setReminderAt(new Date(Date.now() + 60 * 60 * 1000)); setReminderMessage(message); }
    if (action === "read") Speech.speak(message.text, { language: chatLocale() });
    if (action === "forward" && user?.id) setForwardIds([message.id]);
    if (action === "translate") {
      setTranslationMessage(message);
    }
    } catch { Alert.alert(chatT("updateFailed"),chatT("connectionError")); }
  }

  async function forwardSelected() {
    if (!user?.id || !selectedIds.length) return;
    setForwardIds(messages.filter(item=>selectedIds.includes(item.id)).map(item=>item.id));
  }

  function confirmBulkAction(action: "delete" | "recall") {
    if (!user?.id || !selectedIds.length || bulkActionRef.current) return;
    const selected = messages.filter(item=>selectedIds.includes(item.id));
    const owner = scope;
    const controller = reliable.controller;
    if (!controller) return;
    bulkActionRef.current = true;
    let started = false;
    const cancel = () => {if(!started)bulkActionRef.current=false;};
    Alert.alert(chatT(action === "delete" ? "deleteSelected" : "recall"),chatT(action === "delete" ? "deleteSelectedConfirm" : "recallSelectedConfirm"),[
      {text:chatT("cancel"),style:"cancel",onPress:cancel},
      {text:chatT(action === "delete" ? "deleteSelected" : "recall"),style:"destructive",onPress:()=>{
        started=true;
        if(currentScopeRef.current!==owner){bulkActionRef.current=false;return;}
        setBulkBusy(true);
        void applyBulkMessageAction(action,selected,user.id,{remove:deleteDirectMessage,recall:recallDirectMessage,active:()=>currentScopeRef.current===owner,confirmed:controller.applyConfirmedAction}).then(result=>{
          if(currentScopeRef.current!==owner)return;
          setSelectedIds(ids=>ids.filter(id=>!result.succeeded.includes(id)));
          if(result.failed.length||result.ineligible.length)Alert.alert(chatT("updateFailed"),chatT("bulkActionResult",{done:result.succeeded.length,failed:result.failed.length,skipped:result.ineligible.length}));
          void controller.sync();
        }).catch(()=>{if(currentScopeRef.current===owner)Alert.alert(chatT("updateFailed"),chatT("tryAgain"));}).finally(()=>{bulkActionRef.current=false;if(currentScopeRef.current===owner)setBulkBusy(false);});
      }}
    ],{cancelable:true,onDismiss:cancel});
  }

  function addAttachment(attachment: Omit<ChatAttachment, "id">) {
    HapticService.selection();
    setPendingAttachments((current) => [...current, { id: `${Date.now()}-${current.length}`, ...attachment }].slice(0, 10));
  }

  async function capturePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("fuel.cameraPermissionTitle", { defaultValue: chatT("cameraPermission") }), t("fuel.cameraPermissionMessage", { defaultValue: chatT("cameraPermissionBody") }));
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.82,
      allowsEditing: true
    });

    if (!result.canceled && result.assets[0]?.uri) {
      addAttachment({ type: "image", uri: result.assets[0].uri, labelKey: "photo", label: chatT("photo") });
    }
  }

  async function pickAttachment() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("profile.photoPermissionTitle", { defaultValue: chatT("permission") }), chatT("libraryPermissionBody"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true, selectionLimit: Math.max(1,10-pendingAttachments.length),
      quality: 0.82
    });

    if (!result.canceled) {
      result.assets.slice(0, 10).forEach((asset) => {
        addAttachment({
          type: asset.type === "video" ? "video" : "image",
          uri: asset.uri,
          labelKey: asset.type === "video" ? "video" : "attachment",
          label: asset.type === "video"
            ? chatT("video")
            : t("newFeatures.chatDetail.attachmentToken", { defaultValue: chatT("attachment") })
        });
      });
    }
  }

  async function pickVideo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("profile.photoPermissionTitle", { defaultValue: chatT("permission") }), chatT("libraryPermissionBody"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      quality: 0.82
    });

    if (!result.canceled && result.assets[0]?.uri) {
      addAttachment({ type: "video", uri: result.assets[0].uri, labelKey: "video", label: chatT("video") });
    }
  }

  function removePendingAttachment(id: string) {
    setPendingAttachments((current) => current.filter((attachment) => attachment.id !== id));
  }

  async function sendLocation(location: SharedLocation) {
    if (remoteEnabled) {
      if (!reliable.controller || !resolvedThreadId || !user?.id || (!isGroup && !recipientUserId)) throw new Error(chatT("loadError"));
      await reliable.controller.enqueue({clientMessageId:createMessageId(),threadId:resolvedThreadId,senderId:user.id,receiverId:recipientUserId,location});
      shouldScrollLatest.current = true;
      return;
    }
    setMessages((current) => [...current, { id: `location-${Date.now()}`, sender: "me", text: "", location, timestamp: chatTime(new Date()) }]);
  }

  function showThreadOptions() {
    HapticService.selection();
    if (isGroup) { setMenuOpen(false); showGroupMembers(); return; }
    setMenuOpen((open) => !open);
  }

  return (
    <ChatReturnFocus.Provider value={screenFocusRef}><SafeAreaView style={[styles.safeArea,isGroup&&{backgroundColor:groupBackgroundColors[groupBackground.theme]}]}>
      {isGroup&&groupBackground.uri?<View pointerEvents="none" style={StyleSheet.absoluteFill}><Image source={{uri:groupBackground.uri}} resizeMode="cover" style={StyleSheet.absoluteFill}/><View style={[StyleSheet.absoluteFill,{backgroundColor:"rgba(245,240,235,.82)"}]}/></View>:null}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0} style={styles.keyboardView}>
        <View style={styles.header} accessibilityElementsHidden={menuOpen} importantForAccessibility={menuOpen ? "no-hide-descendants" : "auto"}>
          <Pressable ref={screenFocusRef} accessibilityRole="button" accessibilityLabel={chatT("backToChats")} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color={chatPalette.muted} size={24} strokeWidth={2.6} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={isGroup ? chatT("groupInfo") : chatT("viewProfileOf", {name:recipient.name})} accessibilityState={{disabled:!isGroup && !recipientUserId}} disabled={!isGroup && !recipientUserId} onPress={() => isGroup ? showGroupMembers() : recipientUserId && navigation.navigate("UserProfile", { userId: recipientUserId })} style={({ pressed }) => [styles.recipientButton, pressed && styles.pressed]}>
            <ProfileAvatar uri={recipient.avatar} name={recipient.name} size={48} style={styles.avatar}/>
            <View style={styles.recipientCopy}>
              <View style={styles.recipientTitleRow}><Text style={[styles.recipientName,{flexShrink:1}]} numberOfLines={1}>{recipientDisplayName}</Text>{isGroup && group ? <Text style={styles.groupMemberCount}>({chatNumber(group.members.length)})</Text> : null}</View>
              {errorKey ? <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.recipientRole}>{chatT(errorKey)}</Text> : null}
            </View>
          </Pressable>
          <View style={styles.headerActions}>
            {errorKey && !draftError && reliable.snapshot.error !== "storage" ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("retryChat")} accessibilityState={{disabled:statusBusy,busy:statusBusy}} disabled={statusBusy} onPress={retryConversationLoad} style={styles.smallIconButton}>{statusBusy ? <ActivityIndicator color={chatPalette.primary} /> : <RefreshCw color={chatPalette.primary} size={20} />}</Pressable> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={isGroup ? chatT("groupInfo") : chatT("conversationOptions")} accessibilityState={{expanded:menuOpen}} onPress={showThreadOptions} style={({ pressed }) => [styles.smallIconButton, pressed && styles.pressed]}>
              <MoreHorizontal color={chatPalette.muted} size={20} strokeWidth={2.6} />
            </Pressable>
          </View>
        </View>

        {isGroup&&user?.id&&groupManagement.data?.notice?<GroupNoticeBanner owner={user.id} group={threadId} notice={groupManagement.data.notice} onOpen={showGroupMembers}/>:null}
        {menuOpen ? (
          <View style={styles.threadMenuOverlay} accessibilityViewIsModal>
            <Pressable accessibilityRole="button" accessibilityLabel={chatT("close")} onPress={() => setMenuOpen(false)} style={StyleSheet.absoluteFill} />
            <Pressable accessibilityRole="button" accessibilityLabel={isGroup ? chatT("groupInfo") : chatT("conversationOptions")} accessibilityState={{expanded:true}} onPress={showThreadOptions} style={[styles.smallIconButton, styles.threadMenuToggle]}>
              <MoreHorizontal color={chatPalette.muted} size={20} strokeWidth={2.6} />
            </Pressable>
          <View style={styles.threadMenu}>
            <Pressable accessibilityRole="button" onPress={() => {
              setMenuOpen(false);
              if (isGroup) showGroupMembers(); else if (recipientUserId) navigation.navigate("UserProfile", { userId: recipientUserId });
            }} style={({ pressed }) => [styles.threadMenuItem, pressed && styles.pressed]}>
              <Text style={styles.threadMenuText}>{isGroup ? t("newFeatures.common.members") : chatT("viewProfile")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => {
              HapticService.selection();
              const next = !muted;
              setMuted(next);
              if (resolvedThreadId && user?.id) void updateThreadState(resolvedThreadId, user.id, { mutedUntil: next ? "9999-12-31T23:59:59.000Z" : null }).catch(() => { setMuted(!next); Alert.alert(chatT("updateFailed"),chatT("connectionError")); });
              setMenuOpen(false);
            }} style={({ pressed }) => [styles.threadMenuItem, pressed && styles.pressed]}>
              <Text style={styles.threadMenuText}>{muted ? chatT("turnOnNotifications") : chatT("turnOffNotifications")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => {
              if (resolvedThreadId && user?.id) Alert.alert(chatT("clearConfirm"),chatT("clearConfirmBody"),[{text:chatT("cancel"),style:"cancel"},{text:chatT("clear"),style:"destructive",onPress:()=>{
                if (clearingRef.current) return; clearingRef.current=true;
                void clearThreadForUser(resolvedThreadId,user.id).then(async cutoff=>{ await reliable.controller?.applyClearedHistory(cutoff); setSelectedIds([]); setReplyingTo(null); setActiveMessage(null); await reliable.controller?.sync(); })
                  .catch(error=>Alert.alert(chatT("updateFailed"),requestErrorMessage(error,chatT("updateFailedBody"))))
                  .finally(()=>{clearingRef.current=false;});
              }}]);
              else if (!remoteEnabled) setMessages([]);
              setMenuOpen(false);
            }} style={({ pressed }) => [styles.threadMenuItem, pressed && styles.pressed]}>
              <Text style={styles.threadMenuDangerText}>{t("newFeatures.chatDetail.clearLocalChat")}</Text>
            </Pressable>
          </View>
          </View>
        ) : null}

        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" ref={messageScrollRef} scrollEventThrottle={16} onLayout={event=>{messageViewportHeight.current=event.nativeEvent.layout.height;}} onScroll={event=>{messageScrollY.current=event.nativeEvent.contentOffset.y;shouldScrollLatest.current=messageContentHeight.current-messageScrollY.current-messageViewportHeight.current<120;}} onContentSizeChange={(_,height)=>{const snapshot=prependSnapshot.current;if(snapshot&&!reliable.snapshot.loadingOlder){prependSnapshot.current=undefined;requestAnimationFrame(()=>messageScrollRef.current?.scrollTo({y:Math.max(0,snapshot.y+height-snapshot.height),animated:false}));}else if(!snapshot&&shouldScrollLatest.current){requestAnimationFrame(()=>messageScrollRef.current?.scrollToEnd({animated:false}));}messageContentHeight.current=height;}} showsVerticalScrollIndicator={false} contentContainerStyle={styles.messagesContent}>
          {reliable.snapshot.hasMore ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("loadOlder")} accessibilityState={{disabled:reliable.snapshot.loadingOlder||reliable.snapshot.loading,busy:reliable.snapshot.loadingOlder}} disabled={reliable.snapshot.loadingOlder||reliable.snapshot.loading} onPress={loadOlder} style={styles.loadOlderButton}><Text style={styles.loadOlderText}>{chatT("loadOlder")}</Text>{reliable.snapshot.loadingOlder?<ActivityIndicator color={chatPalette.primary}/>:null}</Pressable>:null}
          {remoteEnabled && reliable.snapshot.loading && !messages.length ? <View style={styles.loadingMessages}><ActivityIndicator accessibilityLabel={chatT("loadingMessages")} color={chatPalette.primary}/><Text>{chatT("loadingMessages")}</Text></View>:null}
          <Text style={styles.datePill}>{groupedDate}</Text>
          {messages.length ? messages.map((message) => {
            const mine = message.sender === "me";
            const displayText = chatMessageText(message);
            const sender = chatSenderIdentity(mine,message.senderId,user?.id,groupIdentities,ownProfile,chatT("member"));
            const senderName = sender.name;
            const messageOptions=message.delivery?undefined:()=>setActiveMessage({...message,text:displayText});
            const senderAvatar=<MessageSenderAvatar name={senderName} avatarName={sender.avatarName} uri={sender.avatarUrl} onProfile={sender.id?()=>navigation.navigate("UserProfile",{userId:sender.id}):undefined} onOptions={messageOptions}/>;
            return (
              <View key={message.id} onLayout={(event) => messageOffsets.current.set(message.id, event.nativeEvent.layout.y)}><View style={[styles.messageRow, mine && styles.messageRowMine]}>
                {isGroup && !mine ? senderAvatar : null}
                <View style={[isGroup ? styles.groupMessageContent : styles.messageContent,mine&&{alignItems:"flex-end"}]}>
                {isGroup && (reliable.snapshot.state?.showNicknames??groupPersonal?.showNicknames??true) ? <Text numberOfLines={1} style={styles.senderName}>{senderName}</Text> : null}
                <Pressable accessible={false} onPress={() => message.delivery==="failed" ? showFailedMessage(message) : selectedIds.length && setSelectedIds((ids) => ids.includes(message.id) ? ids.filter((id) => id !== message.id) : [...ids, message.id])} onLongPress={() => { if (!message.delivery) setActiveMessage({ ...message, text: displayText }); }} delayLongPress={350} style={[styles.messageBubble, isGroup && !mine && styles.groupMessageBubble, mine && styles.messageBubbleMine, selectedIds.includes(message.id) && styles.messageBubbleSelected]}>
                  {!message.recalled && message.storyReplyId && user?.id ? <StoryReplyQuote owner={user.id} messageId={message.id} pending={Boolean(message.delivery)}/> : null}
                  {!message.recalled && message.replyToId ? <View style={styles.quotedMessage}><Text numberOfLines={2} style={[styles.replyLabel, mine && styles.replyLabelMine]}>{chatMessageText(messages.find((item) => item.id === message.replyToId)) || chatT("originalMessage")}</Text></View> : null}
                  {message.attachments?.length ? (
                    <View style={[styles.messageAttachmentGrid,(message.attachments?.length ?? 0)>1 && {flexDirection:"row",flexWrap:"wrap",maxWidth:260}]}>
                      {message.attachments.map((attachment) => (
                        <Pressable accessibilityRole="button" accessibilityLabel={chatT("openAttachment", {type:chatT(attachment.type),label:attachmentLabel(attachment)})} accessibilityState={{disabled:!attachment.uri}} disabled={!attachment.uri} key={attachment.id} onLongPress={messageOptions} delayLongPress={350} onPress={() => attachment.uri && setActiveMedia(attachment)} style={styles.messageAttachment}>
                          {attachment.type === "image" && attachment.uri ? (
                            <Image source={{ uri: attachment.uri }} style={[styles.messageAttachmentImage,(message.attachments?.length ?? 0)>1 && {width:120,height:140}]} />
                          ) : attachment.type === "video" && attachment.uri ? (
                            <ChatVideoPreview uri={attachment.uri} />
                          ) : (
                            <View style={styles.messageAttachmentFile}>
                              {attachment.type === "video" ? <Video color={mine ? "#FFFFFF" : chatPalette.muted} size={18} strokeWidth={2.6} /> : <Paperclip color={mine ? "#FFFFFF" : chatPalette.muted} size={18} strokeWidth={2.6} />}
                              <Text style={[styles.messageAttachmentText, mine && styles.messageAttachmentTextMine]}>{attachmentLabel(attachment)}</Text>
                            </View>
                          )}
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  {message.voiceUri ? <ChatVoicePlayer uri={message.voiceUri} mine={mine}/> : null}
                  {message.location ? <LocationMessageCard location={message.location} mine={mine} onLongPress={messageOptions}/> : null}
                  {message.sharedPostId ? <SharedPostMessageCard post={message.sharedPost} onLongPress={messageOptions} onPress={() => navigation.navigate("Community", { postId: message.sharedPostId })} /> : null}
                  {displayText ? <Text accessible accessibilityLabel={chatT("messageLabel", {name:mine?chatT("you"):isGroup?senderName:recipientDisplayName,message:displayText,time:message.createdAt?chatTime(message.createdAt):message.timestamp})} style={[styles.messageText, mine && styles.messageTextMine]}>{displayText}</Text> : null}
                  {message.delivery === "sending" && message.transfer ? <Text accessibilityLiveRegion="polite" style={[styles.messageTime, mine && styles.messageTimeMine]}>{chatT(message.transfer.stage === "preparation" ? "preparingMedia" : message.transfer.stage === "upload" ? "uploadingMedia" : "confirmingMessage")}{message.transfer.progress !== undefined ? ` ${Math.floor(message.transfer.progress*100)}%` : ""}{message.transfer.total && message.transfer.total > 1 ? ` (${message.transfer.item}/${message.transfer.total})` : ""}</Text> : null}<View style={styles.messageMetadata}><Text accessible={false} style={[styles.messageTime, mine && styles.messageTimeMine]}>{message.createdAt?chatTime(message.createdAt):message.timestamp}</Text>{mine ? <Pressable accessibilityRole={message.delivery==="failed"?"button":undefined} accessibilityLabel={chatT(message.delivery==="failed"?"sendFailed":message.delivery==="sending"?"sending":message.delivery==="pending"?"deliveryPending":message.readAt?"read":"messageSent")} accessibilityLiveRegion="polite" disabled={message.delivery!=="failed"} onPress={()=>showFailedMessage(message)} style={{minWidth:message.delivery==="failed"?48:16,minHeight:message.delivery==="failed"?48:16,alignItems:"center",justifyContent:"center"}}>{message.delivery==="failed"?<AlertCircle color="#FDA4AF" size={18}/>:message.delivery==="sending"?<ActivityIndicator size="small" color="#CBD5E1"/>:message.delivery==="pending"?<Clock color="#CBD5E1" size={14}/>:message.readAt?<CheckCheck color="#A7F3D0" size={16}/>:<Check color="#CBD5E1" size={16}/>}</Pressable> : null}</View>
                </Pressable>
                </View>
                {isGroup&&mine?senderAvatar:null}
                {!isGroup&&!message.delivery ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("messageOptionsLabel", {action:selectedIds.length?chatT("selectMessage"):chatT("messageOptions"),message:message.recalled?chatT("recalled"):displayText||chatT(message.voiceUri?"voiceMessage":"attachment")})} accessibilityHint={chatT("messageOptionsHint")} accessibilityState={{selected:selectedIds.includes(message.id),disabled:Boolean(message.delivery)}} disabled={Boolean(message.delivery)} onPress={() => { if (selectedIds.length) setSelectedIds((ids) => ids.includes(message.id) ? ids.filter((id) => id !== message.id) : [...ids, message.id]); else { setActiveMessage({ ...message, text: displayText }); } }} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}}><MoreHorizontal color={chatPalette.muted} size={20}/></Pressable> : null}</View>
              </View>
            );
          }) : !errorKey && !reliable.snapshot.loading ? (
            <View style={styles.emptyChatCard}>
              <Text style={styles.emptyChatTitle}>{t("newFeatures.chatDetail.clearedTitle")}</Text>
              <Text style={styles.emptyChatText}>{t("newFeatures.chatDetail.clearedText")}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.composerWrap}>
{selectedIds.length ? <View style={[styles.selectionBar,{flexWrap:"wrap"}]}><Text accessibilityLiveRegion="polite" style={[styles.selectionText,{width:"100%"}]}>{chatT("selected", {count:selectedIds.length})}</Text>{[
            {label:chatT("deleteSelected"),icon:Trash2,action:()=>confirmBulkAction("delete")},
            {label:chatT("recall"),icon:RotateCcw,action:()=>confirmBulkAction("recall")},
            {label:chatT("forward"),icon:Share2,action:()=>void forwardSelected()}
          ].map(item=><Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{disabled:bulkBusy,busy:bulkBusy}} disabled={bulkBusy} onPress={item.action} style={styles.selectionAction}><item.icon color="#FFFFFF" size={17}/><Text style={styles.selectionActionText}>{item.label}</Text></Pressable>)}<Pressable accessibilityRole="button" accessibilityLabel={chatT("cancelSelection")} accessibilityState={{disabled:bulkBusy}} disabled={bulkBusy} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}} onPress={() => setSelectedIds([])}><X color={chatPalette.muted} size={20}/></Pressable></View> : null}
          {replyingTo ? <View style={styles.replyBar}><View style={{ flex: 1 }}><Text accessibilityLiveRegion="polite" style={styles.replyTitle}>{chatT("replying")}</Text><Text numberOfLines={1} style={styles.replyText}>{chatMessageText(replyingTo) || chatT("attachment")}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={chatT("cancelReply")} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}} onPress={() => setReplyingTo(null)}><X color={chatPalette.muted} size={18} /></Pressable></View> : null}
          {pendingAttachments.length ? (
            <View>{sending ? <Text accessibilityLiveRegion="polite" style={styles.pendingAttachmentText}>{chatT("savingToQueue")}</Text> : null}<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pendingAttachmentRow}>
              {pendingAttachments.map((attachment) => (
                <View key={attachment.id} style={styles.pendingAttachment}>
                  {attachment.type === "image" && attachment.uri ? (
                    <Image source={{ uri: attachment.uri }} style={styles.pendingAttachmentImage} />
                  ) : (
                    <View style={styles.pendingAttachmentFile}>
                      {attachment.type === "video" ? <Video color={chatPalette.muted} size={18} strokeWidth={2.5} /> : <Paperclip color={chatPalette.muted} size={18} strokeWidth={2.5} />}
                    </View>
                  )}
                  <Text numberOfLines={1} style={styles.pendingAttachmentText}>{attachmentLabel(attachment)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={chatT("removeAttachment", {label:attachmentLabel(attachment)})} onPress={() => removePendingAttachment(attachment.id)} style={styles.pendingAttachmentRemove}>
                    <X color="#FFFFFF" size={12} strokeWidth={3} />
                  </Pressable>
                </View>
              ))}
            </ScrollView></View>
          ) : null}
          <View style={[styles.composer,{minHeight:voiceActive?208:48}]}>
            <Pressable accessibilityRole="button" accessibilityLabel={chatT("attachment")} accessibilityState={{expanded:attachmentDrawer,disabled:sending||voiceActive}} disabled={sending||voiceActive} onPress={()=>{Keyboard.dismiss();setAttachmentDrawer(true);}} style={styles.composerIcon}><Paperclip color={chatPalette.primary} size={21}/></Pressable>
            <TextInput editable={!voiceActive} accessibilityLabel={chatT("message")} accessibilityHint={chatT("composerHint")} value={draft} onChangeText={setDraft} placeholder={t("newFeatures.chatDetail.messagePlaceholder")} placeholderTextColor={chatPalette.muted} style={styles.input} multiline />
            {chatRelease.voiceRecording ? <><View style={{width:48,height:48}}/><View pointerEvents="box-none" style={{position:"absolute",bottom:0,right:draft.trim()||pendingAttachments.length?57:0,width:"100%",height:voiceActive?208:48}}><ChatVoiceComposer key={scope} compact onActiveChange={setVoiceActive} enabled={Boolean(remoteEnabled && reliable.controller)} onSend={async clip => { if (!user?.id || !resolvedThreadId || !reliable.controller) throw Error("Conversation unavailable"); await reliable.controller.enqueue({clientMessageId:createMessageId(),threadId:resolvedThreadId,senderId:user.id,receiverId:recipientUserId,mediaType:"voice",mediaLocalUri:clip.uri,replyToId:replyingTo?.id});setReplyingTo(null);shouldScrollLatest.current=true;}}/></View></> : null}
            {draft.trim() || pendingAttachments.length ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("sendMessage")} accessibilityState={{disabled:sending || voiceActive || (!draft.trim() && !pendingAttachments.length),busy:sending}} onPress={sendMessage} disabled={sending || voiceActive || (!draft.trim() && !pendingAttachments.length)} style={({ pressed }) => [styles.sendButton, (!draft.trim() && !pendingAttachments.length) && styles.sendButtonDisabled, pressed && styles.buttonPressed]}>
              <LinearGradient colors={[chatPalette.primary, "#8650E4"]} style={styles.sendGradient}>
                <Send color="#FFFFFF" size={17} strokeWidth={2.7} />
              </LinearGradient>
            </Pressable> : null}
          </View>
        </View>
        <Modal transparent visible={attachmentDrawer} animationType="slide" onRequestClose={()=>setAttachmentDrawer(false)}><View style={{flex:1,justifyContent:"flex-end",backgroundColor:"rgba(20,12,29,.35)"}}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={()=>setAttachmentDrawer(false)}/><SafeAreaView edges={["bottom"]} accessibilityViewIsModal style={{backgroundColor:"#FFFDF9",borderTopLeftRadius:24,borderTopRightRadius:24,padding:20}}><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:"700",color:"#171225"}}>{chatT("attachment")}</Text><Pressable accessibilityRole="button" accessibilityLabel={chatT("close")} onPress={()=>setAttachmentDrawer(false)} style={styles.composerIcon}><X color={chatPalette.muted} size={22}/></Pressable></View>{[
          {label:chatT("takePhoto"),Icon:Camera,action:capturePhoto},
          {label:chatT("attachPhoto"),Icon:Paperclip,action:pickAttachment},
          {label:chatT("attachVideo"),Icon:Video,action:pickVideo},
          {label:chatT("shareLocation"),Icon:MapPin,action:()=>setLocationPickerOpen(true)}
        ].map(({label,Icon,action})=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={()=>{setAttachmentDrawer(false);requestAnimationFrame(()=>{void Promise.resolve(action()).catch(error=>Alert.alert(chatT("updateFailed"),requestErrorMessage(error,chatT("tryAgain"))));});}} style={{minHeight:56,flexDirection:"row",alignItems:"center",gap:16}}><Icon color={chatPalette.primary} size={23}/><Text style={{fontSize:15,color:"#171225"}}>{label}</Text></Pressable>)}</SafeAreaView></View></Modal>
        <LocationPickerModal visible={locationPickerOpen} onClose={() => setLocationPickerOpen(false)} onSend={sendLocation} />
        <MediaViewer attachment={activeMedia} onClose={() => setActiveMedia(null)} />
        <MessageActions message={activeMessage} mine={activeMessage?.sender === "me"} onClose={() => setActiveMessage(null)} onAction={runMessageAction} />
        <LanguagePicker message={translationMessage} onClose={() => setTranslationMessage(null)} onSelect={(language) => { if (translationMessage) void translateMessage(translationMessage, language.label, language.nativeName, update => { const next=typeof update === "function"?update(messages):update; setTranslated(current=>({...current,...Object.fromEntries(next.map(item=>[item.id,item.text]))})); }); setTranslationMessage(null); }} />
        {forwardIds.length > 0 && user?.id && resolvedThreadId ? <ForwardMessagePicker key={scope} userId={user.id} threadId={resolvedThreadId} sourceIds={forwardIds} onClose={()=>setForwardIds([])} onComplete={()=>{setForwardIds([]);setSelectedIds([]);}}/> : null}
        <MessageReminderPicker visible={Boolean(reminderMessage)} value={reminderAt} busy={reminderBusy} onChange={setReminderAt} onClose={() => setReminderMessage(null)} onSet={() => void saveMessageReminder()} />
      </KeyboardAvoidingView>
    </SafeAreaView></ChatReturnFocus.Provider>
  );
}

function attachmentLabel(attachment: ChatAttachment) {
  return attachment.labelKey ? chatT(attachment.labelKey) : attachment.label;
}

function mapRemoteMessage(message: DirectMessage, userId: string): ChatMessage {
  return concealRecalledMessage({ id: message.id, senderId: message.senderId, sender: message.senderId === userId ? "me" : "them", text: message.recalledAt ? chatT("recalled") : message.content, voiceUri: message.mediaType === "voice" && !message.recalledAt ? message.mediaUrl : undefined, attachments: message.attachments?.length && !message.recalledAt ? message.attachments.map((item,index)=>({...item,id:`${message.id}-${index}`,label:chatT("attachment")})) : message.mediaUrl && message.mediaType !== "voice" && !message.recalledAt ? [{ id: `${message.id}-media`, type: message.mediaType === "video" ? "video" : message.mediaType === "file" ? "file" : "image", uri: message.mediaUrl, labelKey: message.mediaType === "video" ? "video" : "attachment", label: message.mediaType === "video" ? chatT("video") : chatT("attachment") }] : undefined, location: message.recalledAt ? undefined : message.location, timestamp: chatTime(message.createdAt), createdAt: message.createdAt, readAt: message.readAt, recalled: Boolean(message.recalledAt), replyToId: message.replyToId, storyReplyId: message.storyReplyId, sharedPostId: message.sharedPostId, sharedPost: message.sharedPost });
}

function SharedPostMessageCard({ post, onPress,onLongPress }: { post?: CommunityPost; onPress: () => void;onLongPress?:()=>void }) {
  useTranslation();
  if (!post) return <View style={sharedStyles.unavailable}><Text style={sharedStyles.unavailableTitle}>{chatT("postUnavailable")}</Text><Text style={sharedStyles.unavailableText}>{chatT("postUnavailableBody")}</Text></View>;
  const video = post.mediaType === "video";
  return <Pressable accessibilityRole="button" accessibilityLabel={chatT("openPost", {name:post.authorName})} onLongPress={onLongPress} delayLongPress={350} onPress={onPress} style={sharedStyles.card}>
    <View style={sharedStyles.authorRow}><ProfileAvatar uri={post.avatarUrl} name={post.authorName} size={34} style={sharedStyles.avatar}/><View style={{ flex: 1 }}><Text numberOfLines={1} style={sharedStyles.author}>{post.authorName}</Text>{post.authorHandle ? <Text numberOfLines={1} style={sharedStyles.handle}>@{post.authorHandle.replace(/^@/, "")}</Text> : null}</View></View>
    {post.imageUrl ? <View style={sharedStyles.mediaWrap}>{video ? <VideoThumbnailPreview uri={post.imageUrl} style={sharedStyles.media} /> : <Image source={{ uri: post.imageUrl }} style={sharedStyles.media} />}{video ? <View style={sharedStyles.play}><Play color="#fff" fill="#fff" size={22} /></View> : null}</View> : null}
    <Text numberOfLines={3} style={sharedStyles.caption}>{post.body || post.title || chatT("post")}</Text>
    <Text style={sharedStyles.open}>{chatT("viewPost")}</Text>
  </Pressable>;
}

const sharedStyles = StyleSheet.create({ card: { width: 230, borderRadius: 16, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.96)", borderWidth: 1, borderColor: "rgba(100,116,139,0.18)" }, authorRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10 }, avatar: { width: 32, height: 32, borderRadius: 16 }, avatarFallback: { alignItems: "center", justifyContent: "center", backgroundColor: "#E7DBFF" }, initial: { color: chatPalette.primary, fontWeight: "900" }, author: { color: "#172033", fontWeight: "900", fontSize: 12 }, handle: { color: chatPalette.muted, fontSize: 10, marginTop: 1 }, mediaWrap: { height: 210, backgroundColor: "#111", position: "relative" }, media: { width: "100%", height: "100%" }, play: { position: "absolute", alignSelf: "center", top: "40%", width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }, caption: { color: "#283247", fontSize: 12, lineHeight: 17, paddingHorizontal: 10, paddingTop: 9 }, open: { color: chatPalette.primary, fontSize: 11, fontWeight: "900", padding: 10 }, unavailable: { width: 220, borderRadius: 14, padding: 14, backgroundColor: "rgba(255,255,255,0.92)" }, unavailableTitle: { color: "#172033", fontWeight: "900", fontSize: 13 }, unavailableText: { color: chatPalette.muted, fontSize: 11, lineHeight: 16, marginTop: 4 } });

function ChatVideoPreview({ uri }: { uri: string }) {
  return <VideoThumbnailPreview uri={uri} style={styles.messageAttachmentVideo} />;
}

function MediaViewer({ attachment, onClose }: { attachment: ChatAttachment | null; onClose: () => void }) {
  useTranslation();
  const [resolved,setResolved]=useState<{original:string;uri:string}>({original:"",uri:""});
  const mediaUri=resolved.original===attachment?.uri?resolved.uri:attachment?.uri;
  useEffect(()=>{if(!attachment?.uri)return;let active=true;void resolveChatAttachment(attachment.uri).then(uri=>{if(active)setResolved({original:attachment.uri!,uri});}).catch(()=>undefined);return()=>{active=false;};},[attachment?.uri]);
  const player = useVideoPlayer(attachment?.type === "video" && mediaUri ? mediaUri : null, (instance) => { instance.loop = false; });
  useEffect(() => { if (attachment?.type === "video") player.play(); }, [attachment?.type, mediaUri, player]);
  return <ChatModal title={chatT("attachmentViewer")} visible={Boolean(attachment)} animationType="fade" onRequestClose={onClose}><View style={styles.mediaBackdrop}><Pressable accessibilityRole="button" accessibilityLabel={chatT("closeAttachmentViewer")} onPress={onClose} style={styles.mediaClose}><X color="#FFFFFF" size={26} /></Pressable>{attachment?.type === "video" ? <VideoView player={player} nativeControls contentFit="contain" surfaceType="textureView" style={styles.mediaFull} /> : attachment?.uri ? <Image accessible accessibilityLabel={attachmentLabel(attachment)} source={{ uri: mediaUri }} resizeMode="contain" style={styles.mediaFull} /> : null}</View></ChatModal>;
}

type MessageAction = "copy" | "forward" | "delete" | "select" | "reply" | "remind" | "translate" | "read" | "recall";
function MessageActions({ message, mine, onClose, onAction }: { message: ChatMessage | null; mine: boolean; onClose: () => void; onAction: (action: MessageAction) => void }) {
  useTranslation();
  const actions = [{ key: "copy" as const, label: chatT("copy"), icon: Copy }, { key: "forward" as const, label: chatT("forward"), icon: Share2 }, { key: "delete" as const, label: chatT("deleteForMe"), icon: Trash2 }, { key: "select" as const, label: chatT("select"), icon: CheckSquare }, { key: "reply" as const, label: chatT("quote"), icon: CornerUpLeft }, { key: "remind" as const, label: chatT("reminder"), icon: Bell }, { key: "translate" as const, label: chatT("translate"), icon: Languages }, { key: "read" as const, label: chatT("read"), icon: Volume2 }, ...(mine ? [{ key: "recall" as const, label: chatT("recall"), icon: RotateCcw }] : [])];

  return <ChatModal title={chatT("messageActions")} visible={Boolean(message)} transparent animationType="fade" onRequestClose={onClose}><View style={styles.actionBackdrop}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1}}><Pressable accessible={false} onPress={onClose} style={styles.actionDismissArea}><Pressable accessible={false} onPress={event => event.stopPropagation()} style={styles.actionCard}>{actions.filter(action=>!message?.voiceUri||!["copy","translate","read"].includes(action.key)).map(({ key, label, icon: Icon }) => <Pressable accessibilityRole="button" accessibilityLabel={label} key={key} onPress={() => void onAction(key)} style={styles.actionItem}><Icon color={key === "delete" ? "#FF8A8A" : "#F4F4F5"} size={18} /><Text style={[styles.actionText, key === "delete" && { color: "#FF8A8A" }]}>{label}</Text></Pressable>)}</Pressable></Pressable></ScrollView></View></ChatModal>;
}

function LanguagePicker({ message, onClose, onSelect }: { message: ChatMessage | null; onClose: () => void; onSelect: (language: typeof languageOptions[number]) => void }) {
  useTranslation();
  return <ChatModal title={chatT("translateTo")} visible={Boolean(message)} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.reminderBackdrop}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.reminderCard}>
        <Text accessibilityRole="header" style={styles.reminderTitle}>{chatT("chooseLanguage")}</Text>
        {languageOptions.map(language => <Pressable key={language.code} accessibilityRole="button" accessibilityLabel={language.nativeName} onPress={() => onSelect(language)} style={{ minHeight: 48, paddingVertical: 12 }}><Text style={styles.threadMenuText}>{language.nativeName}</Text></Pressable>)}
      </ScrollView>
    </View>
  </ChatModal>;
}

async function translateMessage(message: ChatMessage, language: string, languageName: string, setMessages: Dispatch<SetStateAction<ChatMessage[]>>) {
  if (!supabase || !message.text) return;
  const { data, error } = await supabase.functions.invoke<{ translation?: string }>("translate-message", { body: { text: message.text, targetLanguage: language } });
  if (error || !data?.translation) return Alert.alert(chatT("translationUnavailable"), chatT("connectionError"));
  setMessages((items) => items.map((item) => item.id === message.id ? { ...item, text: `${message.text}\n\n${languageName}: ${data.translation}` } : item));
}

const styles = StyleSheet.create({
  retryButton: {minHeight:48,minWidth:48,paddingHorizontal:12,justifyContent:"center",borderRadius:14,backgroundColor:chatPalette.primary},
  retryText: {color:"#fff",fontWeight:"700"},
  loadOlderButton: {minHeight:48,padding:12,alignSelf:"center",justifyContent:"center",borderRadius:14,backgroundColor:chatPalette.primarySoft},
  loadOlderText: {color:chatPalette.primary,fontWeight:"700"},
  loadingMessages: {minHeight:160,alignItems:"center",justifyContent:"center",gap:12},
  pendingControls: {flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:8,padding:8},
  safeArea: {
    flex: 1,
    backgroundColor: chatPalette.background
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
    backgroundColor: chatPalette.surface,
    borderBottomWidth: 1,
    borderBottomColor: chatPalette.line
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: chatPalette.primarySoft
  },
  recipientButton: {
    minHeight: 48,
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
  avatarFallback: { alignItems: "center", justifyContent: "center", backgroundColor: chatPalette.primarySoft },
  avatarEmoji: { fontSize: 23 },
  recipientCopy: {
    flex: 1,
    minWidth: 0
  },
  recipientName: {
    color: chatPalette.text,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  recipientRole: {
    color: chatPalette.muted,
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
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: chatPalette.primarySoft
  },
  smallIconButtonActive: {
    backgroundColor: "rgba(16,185,129,0.14)"
  },
  threadMenuOverlay: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 30 },
  threadMenuToggle: { position: "absolute", top: 12, right: 16 },
  threadMenu: {
    position: "absolute",
    top: 62,
    right: 14,
    zIndex: 30,
    width: 190,
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: chatPalette.line,
    shadowColor: chatPalette.text,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 10
  },
  threadMenuItem: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: chatPalette.line
  },
  threadMenuText: {
    color: chatPalette.text,
    fontSize: 13,
    fontWeight: "800"
  },
  threadMenuDangerText: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "900"
  },
  callBanner: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: chatPalette.primary,
    shadowColor: chatPalette.text,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 6
  },
  callPulse: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "#10B981"
  },
  callCopy: {
    flex: 1,
    minWidth: 0
  },
  callTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900"
  },
  callText: {
    color: "rgba(255,255,255,0.68)",
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700"
  },
  endCallButton: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(239,68,68,0.92)"
  },
  endCallText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900"
  },
  messagesContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16
  },
  datePill: {
    alignSelf: "center",
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    color: chatPalette.muted,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 12
  },
  recipientTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  groupMemberCount: { flexShrink: 0, color: chatPalette.text, fontSize: 17, fontWeight: "700" },
  senderAvatar: { width: 32, height: 32, alignSelf: "flex-start", marginTop: 3, marginRight: 8, borderRadius: 10, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: chatPalette.primarySoft },
  senderAvatarImage: { width: 32, height: 32 },
  senderAvatarFallback: { fontSize: 21 },
  senderName: { color: chatPalette.muted, fontSize: 11, lineHeight: 16, marginBottom: 3 },
  messageContent: { maxWidth: "78%", flexShrink: 1 },
  groupMessageContent: { maxWidth: "76%", flexShrink: 1, alignItems: "flex-start" },
  groupMessageBubble: { maxWidth: "100%" },
  messageRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6
  },
  messageRowMine: {
    justifyContent: "flex-end"
  },
  messageBubble: {
    maxWidth: "100%",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderBottomLeftRadius: 4,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: chatPalette.line
  },
  messageBubbleMine: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 4,
    backgroundColor: chatPalette.primary,
    borderColor: chatPalette.primary
  },
  messageBubbleSelected: { borderWidth: 3, borderColor: "#8B5CF6" },
  messageAttachmentGrid: {
    gap: 8,
    marginBottom: 8
  },
  messageAttachment: {
    overflow: "hidden",
    borderRadius: 14
  },
  messageAttachmentImage: {
    width: 190,
    height: 140,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)"
  },
  messageAttachmentVideo: { width: 190, height: 230, backgroundColor: "#151225" },
  messageAttachmentFile: {
    minWidth: 150,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "rgba(100,116,139,0.12)"
  },
  messageAttachmentText: {
    color: chatPalette.muted,
    fontSize: 12,
    fontWeight: "900"
  },
  messageAttachmentTextMine: {
    color: "#FFFFFF"
  },
  messageText: {
    color: chatPalette.text,
    fontSize: 13,
    fontWeight: "400",
    lineHeight: 18
  },
  messageTextMine: {
    color: "#FFFFFF"
  },
  quotedMessage: { marginBottom: 5, paddingHorizontal: 7, paddingVertical: 5, borderLeftWidth: 3, borderLeftColor: "#8B5CF6", borderRadius: 6, backgroundColor: "rgba(139,92,246,.09)" },
  replyLabel: { color: chatPalette.muted, fontSize: 10, fontWeight: "800", lineHeight: 14 },
  replyLabelMine: { color: "rgba(255,255,255,.75)" },
  messageMetadata: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4, marginTop: 3 },
  messageTime: {
    color: chatPalette.muted,
    fontSize: 10,
    fontWeight: "500",
    textAlign: "right"
  },
  messageTimeMine: {
    color: "rgba(255,255,255,0.85)"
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
    color: chatPalette.text,
    fontSize: 18,
    fontWeight: "900"
  },
  emptyChatText: {
    color: chatPalette.muted,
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
    backgroundColor: chatPalette.surface,
    borderTopWidth: 1,
    borderTopColor: chatPalette.line
  },
  replyBar: { width: "100%", maxWidth: 428, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8, padding: 10, borderLeftWidth: 3, borderLeftColor: "#8B5CF6", borderRadius: 10, backgroundColor: chatPalette.primarySoft },
  replyTitle: { color: chatPalette.primary, fontSize: 11, fontWeight: "900" },
  replyText: { color: chatPalette.muted, marginTop: 2, fontSize: 11 },
  selectionBar: { width: "100%", maxWidth: 428, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 10, borderRadius: 14, backgroundColor: chatPalette.primarySoft },
  selectionText: { flex: 1, color: "#4C1D95", fontSize: 12, fontWeight: "900" },
  selectionAction: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: chatPalette.primary },
  selectionActionText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  composerActions: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
    marginBottom: 8
  },
  pendingAttachmentRow: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    gap: 8,
    paddingBottom: 8
  },
  pendingAttachment: {
    width: 88,
    minHeight: 88,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: chatPalette.primarySoft,
    borderWidth: 1,
    borderColor: chatPalette.line
  },
  pendingAttachmentImage: {
    width: "100%",
    height: 62,
    backgroundColor: "#E2E8F0"
  },
  pendingAttachmentFile: {
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E2E8F0"
  },
  pendingAttachmentText: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    color: chatPalette.muted,
    fontSize: 10,
    fontWeight: "900"
  },
  pendingAttachmentRemove: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "rgba(10,30,61,0.72)"
  },
  composerIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: chatPalette.primarySoft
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
    color: chatPalette.text,
    backgroundColor: chatPalette.primarySoft,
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
  },
  mediaBackdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(5,8,18,0.96)" },
  mediaFull: { width: "100%", height: "78%" },
  mediaClose: { position: "absolute", zIndex: 2, top: 54, right: 22, width: 48, height: 48, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)" },
  actionBackdrop: { flex: 1, backgroundColor: "rgba(5,8,18,0.3)" },
  actionDismissArea: { flex: 1, padding: 16, alignItems: "center" },
  actionCard: { alignSelf: "center", width: "100%", maxWidth: 326, flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8, paddingVertical: 10, borderRadius: 10, backgroundColor: "#3A3A3C", shadowColor: "#000", shadowOpacity: .28, shadowRadius: 12, elevation: 12 },
  actionItem: { width: "20%", minHeight: 62, alignItems: "center", justifyContent: "center", gap: 6 },
  actionText: { color: "#F4F4F5", fontSize: 10, fontWeight: "700" },
  reminderBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(5,8,18,.58)" },
  reminderCard: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: Platform.OS === "ios" ? 34 : 22, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: "#FFFFFF" },
  reminderTitle: { color: chatPalette.text, fontSize: 21, fontWeight: "900" },
  pickers: { flexDirection: "row", alignItems: "center", height: 174, marginTop: 12, overflow: "hidden", borderRadius: 18, backgroundColor: chatPalette.primarySoft },
  datePicker: { flex: 1, height: 170 },
  timePicker: { width: 145, height: 170 },
  quickRow: { gap: 8, paddingVertical: 14 },
  quickButton: { minHeight: 48, justifyContent: "center", paddingHorizontal: 13, paddingVertical: 10, borderRadius: 11, backgroundColor: "#E8EDF4" },
  quickText: { color: chatPalette.text, fontSize: 11, fontWeight: "800" },
  reminderSelection: { color: chatPalette.muted, fontSize: 12, fontWeight: "700", textAlign: "center", marginBottom: 14 },
  reminderActions: { flexDirection: "row", gap: 10 },
  reminderCancel: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 15, backgroundColor: "#E8EDF4" },
  reminderCancelText: { color: "#475569", fontSize: 14, fontWeight: "900" },
  reminderSet: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 15, backgroundColor: "#10B981" },
  reminderSetText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" }
});
