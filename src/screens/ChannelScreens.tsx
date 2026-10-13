import { ChannelPostMedia } from "../components/ChannelPostMedia";
import { VideoThumbnailPreview } from "../components/VideoThumbnailPreview";
import type { ChannelDraftMedia } from "../services/ChannelPublicationService";
import { ChannelPostInteractions } from "../components/ChannelPostInteractions";
import { useTranslation } from "react-i18next";
import { createMessageId as randomUUID } from "../services/MessagingService";
import { readChannelDraft, writeChannelDraft, publishChannelDraft, retainChannelPhoto } from "../services/ChannelPublicationService";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import {
  BadgeCheck,
  BarChart3,
  Bell,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  ImagePlus,
  LockKeyhole,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Plus,
  Radio,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  UserMinus,
  UsersRound,
  X
} from "lucide-react-native";
import { useCallback, useMemo, useRef, useEffect, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import {
  createChannel,
  formatChannelCount,
  getEducatorLevel,
  joinOpenChannel,
  loadChannelDetail,
  loadChannelJoinRequests,
  loadChannelPostPage,
  type ChannelPostCursor,
  loadChannels,
  resolveChannelJoinRequest,
  submitChannelJoinRequest,
  type Channel,
  type ChannelInput,
  type ChannelJoinRequest,
  type ChannelPost,
  type ChannelVisibility
} from "../data/channels";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type ChannelTab = "joined" | "discover" | "trending";
type ChannelFormState = Omit<ChannelInput, "ownerId">;

const socialBackground = "#F0F4F8";
const navy = "#0A1E3D";
const muted = "#64748B";
const blue = "#3B82F6";
const purple = "#8B5CF6";

const channelTabs: Array<{ id: ChannelTab; label: string }> = [
  { id: "joined", label: "Joined" },
  { id: "discover", label: "Discover" },
  { id: "trending", label: "Trending" }
];

export function ChannelsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeTab, setActiveTab] = useState<ChannelTab>("joined");
  const [refreshing, setRefreshing] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const userId = user?.id ?? "local-user";

  const load = useCallback(async () => {
    setChannels(await loadChannels(userId));
  }, [userId]);

  useFocusEffect(useCallback(() => {
    void load().catch(error => Alert.alert("Channel unavailable", error instanceof Error ? error.message : "Please retry."));
  }, [load]));

  const visibleChannels = useMemo(() => {
    if (activeTab === "joined") {
      return channels.filter((channel) => channel.isJoined || channel.isOwner);
    }
    if (activeTab === "trending") {
      return [...channels].sort((a, b) => b.engagementScore - a.engagementScore);
    }

    return channels.filter((channel) => !channel.isJoined || channel.isOwner);
  }, [activeTab, channels]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ChannelHeader
        title="Channels"
        subtitle="Owner-led health communities"
        onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Main", { screen: "Community" })}
        right={<IconCircle onPress={() => navigation.navigate("Notifications")} icon={<Bell color={muted} size={18} strokeWidth={2.5} />} />}
      />
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={blue} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.segmented}>
          {channelTabs.map((tab) => (
            <Pressable
              key={tab.id}
              accessibilityRole="button"
              accessibilityState={{ selected: activeTab === tab.id }}
              onPress={() => {
                HapticService.selection();
                setActiveTab(tab.id);
              }}
              style={({ pressed }) => [styles.segment, activeTab === tab.id && styles.segmentActive, pressed && styles.pressed]}
            >
              <Text style={[styles.segmentText, activeTab === tab.id && styles.segmentTextActive]}>{tab.label}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable accessibilityRole="button" onPress={() => setCreateSheetOpen(true)} style={({ pressed }) => [styles.createEntry, pressed && styles.pressed]}>
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.createIcon}>
            <Plus color="#FFFFFF" size={18} strokeWidth={3} />
          </LinearGradient>
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Create a Channel</Text>
            <Text style={styles.rowSubtitle}>Build a group, teach, and grow toward educator tools.</Text>
          </View>
          <ChevronRight color={muted} size={19} strokeWidth={2.5} />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{activeTab === "joined" ? "Your Channels" : activeTab === "trending" ? "Trending Now" : "Discover Channels"}</Text>
          <Text style={styles.sectionMeta}>{visibleChannels.length}</Text>
        </View>

        {visibleChannels.map((channel) => (
          <ChannelListRow
            key={channel.id}
            channel={channel}
            onPress={() => navigation.navigate("ChannelDetail", { channelId: channel.id })}
            onRequests={() => navigation.navigate("ChannelRequests", { channelId: channel.id })}
          />
        ))}

        <View style={styles.bottomSpace} />
      </ScrollView>
      <CreateChannelSheet
        visible={createSheetOpen}
        onClose={() => setCreateSheetOpen(false)}
        onCreate={() => {
          setCreateSheetOpen(false);
          navigation.navigate("CreateChannel");
        }}
      />
    </SafeAreaView>
  );
}

export function ChannelDetailScreen() {
  const { t } = useTranslation();
  const generation = useRef(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [cursor, setCursor] = useState<ChannelPostCursor>();
  const [total, setTotal] = useState(0);
  const [spotlight, setSpotlight] = useState<ChannelPost>();
  const pendingPage = useRef(false);
  const [paging, setPaging] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ChannelDetail">>();
  const { user } = useAuth();
  const { profile } = useProfile();
  const channelId = route.params?.channelId ?? "";
  const userId = user?.id ?? "local-user";
  const authorName = profile.fullName || user?.email?.split("@")[0] || "Peefit Member";
  const [loadedScope,setLoadedScope] = useState<string>();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [posts, setPosts] = useState<ChannelPost[]>([]);
  const [joinReasonOpen, setJoinReasonOpen] = useState(false);
  const [reason, setReason] = useState("");


  const load = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true); setFailed(false);
    try { const [nextChannel, page] = await Promise.all([
      loadChannelDetail(channelId, userId),
      loadChannelPostPage(channelId)
    ]);
    if (!nextChannel) throw new Error("This channel is unavailable or you do not have access.");
    if (version !== generation.current) return;
    setLoadedScope(userId+"|"+channelId); setChannel(nextChannel); setPosts(page.posts); setTotal(page.total); setCursor(page.next); setSpotlight(page.pinned);
    } catch { if (version === generation.current) setFailed(true); } finally { if (version === generation.current) setLoading(false); }
  }, [channelId, userId]);

  useFocusEffect(useCallback(() => {
    setChannel(null); setPosts([]); void load();
    return () => { generation.current++; };
  }, [load]));

  if (!channel || loadedScope!==userId+"|"+channelId) {
    return (
      <SafeAreaView style={[styles.safeArea,{backgroundColor:"#F5F0EB"}]}>
        <ChannelHeader title={t("channelsRepair.channel")} onBack={() => navigation.goBack()} /><Text style={styles.emptyText}>{t(loading ? "common.loading" : "channelsRepair.loadError")}</Text>{failed ? <ActionPill label={t("common.retry")} onPress={() => void load()} /> : null}
      </SafeAreaView>
    );
  }

  const pinnedPost = spotlight;
  const regularPosts = posts;
  const openPost = (post: ChannelPost) => navigation.navigate("ChannelPostDetail", { channelId, postId: post.id });
  const more = async () => {
    if (!cursor || pendingPage.current) return; pendingPage.current = true; setPaging(true); const version = generation.current;
    try { const page = await loadChannelPostPage(channelId, cursor); if (version === generation.current) { setPosts(current => [...current, ...page.posts.filter(p => !current.some(old => old.id === p.id))]); setCursor(page.next); setTotal(page.total); } } catch { if (version === generation.current) setFailed(true); } finally { pendingPage.current = false; setPaging(false); }
  };

  async function handleJoin() {
    if (!channel) {
      return;
    }

    HapticService.selection();
    if (channel.visibility === "private") {
      Alert.alert("Invite only", "Private channels are prepared for a future invite flow.");
      return;
    }
    if (channel.requiresApproval) {
      setJoinReasonOpen(true);
      return;
    }

    await joinOpenChannel(channel.id, userId);
    await load();
  }

  async function submitReason() {
    if (!channel || !reason.trim()) {
      return;
    }

    await submitChannelJoinRequest({ channelId: channel.id, userId, userName: authorName, reason });
    setReason("");
    setJoinReasonOpen(false);
    Alert.alert("Request sent", "The channel owner can approve your request from their owner tools.");
  }


  return (
    <SafeAreaView style={[styles.safeArea,{backgroundColor:"#F5F0EB"}]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contentFlush} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}>
        <View style={styles.coverCard}>
          <Image source={{ uri: channel.coverImage }} style={styles.coverImage} />
          <LinearGradient colors={["rgba(10,30,61,0.08)", "rgba(10,30,61,0.72)"]} style={styles.coverOverlay} />
          <View style={styles.coverTop}>
            <IconCircle onPress={() => navigation.goBack()} icon={<ChevronLeft color="#FFFFFF" size={22} strokeWidth={2.7} />} dark />
            <IconCircle onPress={() => Share.share({ title: channel.title, message: `Join ${channel.title} on Peefit: ${channel.handle}` })} icon={<MoreHorizontal color="#FFFFFF" size={20} strokeWidth={2.7} />} dark />
          </View>
          <View style={styles.coverBottom}>
            <Image source={{ uri: channel.avatarImage }} style={styles.channelAvatarLarge} />
            <View style={styles.coverText}>
              <View style={styles.titleLine}>
                <Text style={styles.coverTitle}>{channel.title}</Text>
                {channel.educatorEligible ? <ShieldCheck color="#7DD3FC" size={17} strokeWidth={2.6} /> : channel.isVerified ? <BadgeCheck color="#7DD3FC" size={17} strokeWidth={2.6} /> : null}
              </View>
              <Text style={styles.coverMeta}>{channel.handle} - {formatChannelCount(channel.memberCount)} members</Text>
            </View>
          </View>
        </View>

        <View style={styles.detailPad}>
          <Text style={styles.detailDescription}>{channel.description}</Text>
          <View style={styles.channelBadgeRow}>
            <SmallBadge text={channel.category} tone="blue" />
            <SmallBadge text={channel.visibility === "approval" ? "Approval" : channel.visibility === "private" ? "Private" : "Open"} tone={channel.visibility === "open" ? "green" : "amber"} />
            <SmallBadge text={getEducatorLevel(channel.memberCount).name} tone="purple" />
          </View>

          <View style={styles.detailActions}>
            {channel.isOwner ? (
              <>
                <ActionPill label="Dashboard" icon={<BarChart3 color={navy} size={16} strokeWidth={2.5} />} onPress={() => navigation.navigate("ChannelOwnerDashboard", { channelId: channel.id })} secondary />
                <ActionPill label="Post" icon={<Plus color="#FFFFFF" size={16} strokeWidth={3} />} onPress={() => navigation.navigate("ChannelComposer", { channelId: channel.id })} />
              </>
            ) : (
              <>
                <ActionPill label={channel.isJoined ? "Joined" : channel.requiresApproval ? "Request" : "Join"} icon={<UsersRound color={channel.isJoined ? navy : "#FFFFFF"} size={16} strokeWidth={2.5} />} onPress={handleJoin} secondary={channel.isJoined} />
                <ActionPill label="Share" icon={<Send color={navy} size={16} strokeWidth={2.5} />} onPress={() => Share.share({ message: `Join ${channel.title} on Peefit.` })} secondary />
              </>
            )}
          </View>

          {pinnedPost ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t("channelsRepair.pinned")}</Text>
                <Pin color={purple} size={16} strokeWidth={2.5} />
              </View>
              <ChannelPostCard
                post={pinnedPost}
                onOpen={() => openPost(pinnedPost)} onImageOpen={() => navigation.navigate("ChannelPostDetail",{channelId,postId:pinnedPost.id,openImage:true})}
                onChanged={() => void load()} onDeleted={() => void load()}
              />
            </>
          ) : null}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("channelsRepair.feed")}</Text>
            <Text style={styles.sectionMeta}>{total}</Text>
          </View>

          {failed ? <ActionPill label={t("common.retry")} onPress={() => void load()} /> : null}
          {regularPosts.length ? regularPosts.map((post) => (
            <ChannelPostCard
              key={post.id}
              post={post}
              onOpen={() => openPost(post)} onImageOpen={() => navigation.navigate("ChannelPostDetail",{channelId,postId:post.id,openImage:true})}
              onChanged={() => void load()} onDeleted={() => void load()}
            />
          )) : !failed && !loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>{t("community.noPosts")}</Text>
              <Text style={styles.emptyText}>{t("profileCleanup.emptyPosts")}</Text>
            </View>
          ) : null}
          {cursor ? <ActionPill label={paging ? t("common.loading") : t("savedPosts.more")} disabled={paging} onPress={() => void more()} /> : null}
        </View>
      </ScrollView>

      {channel.isOwner ? (
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("ChannelComposer", { channelId: channel.id })} style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
          <LinearGradient colors={[blue, purple]} style={styles.fabGradient}>
            <Plus color="#FFFFFF" size={23} strokeWidth={3} />
          </LinearGradient>
        </Pressable>
      ) : null}

      <Modal visible={joinReasonOpen} transparent animationType="slide" onRequestClose={() => setJoinReasonOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0} style={styles.sheetOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setJoinReasonOpen(false)} />
          <Pressable style={styles.sheetCard} onPress={(event) => event.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Why do you want to join?</Text>
              <IconCircle onPress={() => setJoinReasonOpen(false)} icon={<X color={muted} size={18} strokeWidth={2.6} />} />
            </View>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Tell the owner what you hope to learn..."
              placeholderTextColor="#94A3B8"
              multiline
              style={[styles.input, styles.textArea]}
            />
            <ActionPill label="Send Request" icon={<Send color="#FFFFFF" size={16} strokeWidth={2.6} />} onPress={submitReason} disabled={!reason.trim()} />
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

export function CreateChannelScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<ChannelFormState>({
    title: "",
    handle: "",
    description: "",
    category: "Wellness",
    visibility: "open",
    requiresApproval: false
  });

  async function submit() {
    if (creating) return;
    if (!form.title.trim() || !form.description.trim()) {
      Alert.alert("Almost there", "Add a title and description so members know what your channel is about.");
      return;
    }

    if (!user?.id) { Alert.alert("Sign in", "Sign in to create a channel."); return; }
    setCreating(true);
    try {
      const channel = await createChannel({ ...form, ownerId: user.id });
      navigation.replace("ChannelDetail", { channelId: channel.id });
    } catch (error) {
      Alert.alert("Channel not created", error instanceof Error ? error.message : "Please try again.");
    } finally { setCreating(false); }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ChannelHeader title="Create Channel" subtitle="Start small. Teach clearly." onBack={() => navigation.goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FormLabel label="Channel name" />
        <TextInput value={form.title} onChangeText={(title) => setForm((current) => ({ ...current, title }))} placeholder="Strength Starters" placeholderTextColor="#94A3B8" style={styles.input} />
        <FormLabel label="Handle" />
        <TextInput value={form.handle} onChangeText={(handle) => setForm((current) => ({ ...current, handle }))} placeholder="@strengthstarters" placeholderTextColor="#94A3B8" autoCapitalize="none" style={styles.input} />
        <FormLabel label="Description" />
        <TextInput value={form.description} onChangeText={(description) => setForm((current) => ({ ...current, description }))} placeholder="What members will learn here..." placeholderTextColor="#94A3B8" multiline style={[styles.input, styles.textArea]} />
        <FormLabel label="Category" />
        <View style={styles.categoryGrid}>
          {["Wellness", "Workouts", "Nutrition", "Recovery"].map((category) => (
            <SelectablePill key={category} label={category} selected={form.category === category} onPress={() => setForm((current) => ({ ...current, category }))} />
          ))}
        </View>
        <FormLabel label="Visibility" />
        <View style={styles.categoryGrid}>
          {[
            { id: "open", label: "Open" },
            { id: "approval", label: "Approval" },
            { id: "private", label: "Private" }
          ].map((item) => (
            <SelectablePill
              key={item.id}
              label={item.label}
              selected={form.visibility === item.id}
              onPress={() => setForm((current) => ({ ...current, visibility: item.id as ChannelVisibility, requiresApproval: item.id === "approval" }))}
            />
          ))}
        </View>
        <View style={styles.settingRow}>
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Require join reason</Text>
            <Text style={styles.rowSubtitle}>Members explain why they want access before approval.</Text>
          </View>
          <Switch value={form.requiresApproval} onValueChange={(requiresApproval) => setForm((current) => ({ ...current, requiresApproval, visibility: requiresApproval ? "approval" : current.visibility }))} />
        </View>
        <ActionPill label={creating ? "Creating..." : "Create Channel"} disabled={creating} icon={<Plus color="#FFFFFF" size={16} strokeWidth={3} />} onPress={submit} />
      </ScrollView>
    </SafeAreaView>
  );
}

export function ChannelComposerScreen() {
  const { t } = useTranslation(), navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route=useRoute<RouteProp<RootStackParamList,"ChannelComposer">>();const channelId=route.params?.channelId ?? "";
  const {user}=useAuth(),{profile}=useProfile();
  const scope=useRef(0),publishing=useRef(false),controller=useRef<AbortController | undefined>(undefined);
  const [channel,setChannel]=useState<Channel|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[draftError,setDraftError]=useState(false),[restore,setRestore]=useState(0);
  const [draftId,setDraftId]=useState(randomUUID),[content,setContent]=useState(""),[media,setMedia]=useState<ChannelDraftMedia[]>([]),[pinned,setPinned]=useState(false),[commentsEnabled,setCommentsEnabled]=useState(true);
  const [progress,setProgress]=useState<{phase:"prepare"|"upload"|"publish";value:number}>({phase:"upload",value:0}),[preview,setPreview]=useState(false),[selecting,setSelecting]=useState(false);
  useFocusEffect(useCallback(()=>{let active=true;void loadChannelDetail(channelId,user?.id??"").then(value=>{if(active)setChannel(value);}).catch(()=>{if(active)Alert.alert(t("common.error"),t("channelsRepair.loadError"));});return()=>{active=false;controller.current?.abort();};},[channelId,user?.id,t]));
  useEffect(()=>{const version=++scope.current;controller.current?.abort();setReady(false);setBusy(false);setSelecting(false);setDraftError(false);setPreview(false);setContent("");setMedia([]);
    if(user?.id)void readChannelDraft(user.id,channelId).then(draft=>{if(version!==scope.current)return;setDraftId(draft.id);setContent(draft.content);setMedia(draft.media??(draft.mediaUrl?[{id:"photo",uri:draft.mediaUrl,type:"image"}]:[]));setPinned(draft.pinned);setCommentsEnabled(draft.commentsEnabled);setReady(true);}).catch(()=>{if(version===scope.current)setDraftError(true);});
    return()=>{scope.current++;controller.current?.abort();};},[channelId,user?.id,restore]);
  useEffect(()=>{if(ready&&user?.id)void writeChannelDraft(user.id,channelId,{id:draftId,content,media,pinned,commentsEnabled}).catch(()=>setDraftError(true));},[ready,user?.id,channelId,draftId,content,media,pinned,commentsEnabled]);
  const changed=()=>setDraftId(randomUUID());
  async function pick(type:"image"|"video") {
    if(!user||selecting||busy)return;const version=scope.current;setSelecting(true);
    try {const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();if(!permission.granted)throw Error("permission");if(version!==scope.current)return;
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:type==="image"?["images"]:["videos"],allowsMultipleSelection:true,selectionLimit:10-media.length,quality:.82,orderedSelection:true});
      if(result.canceled||version!==scope.current)return;
      const selected:ChannelDraftMedia[]=[];for(const asset of result.assets.slice(0,10-media.length)){const uri=await retainChannelPhoto(user.id,asset.uri,type);selected.push({id:randomUUID(),uri,type});}
      if(version===scope.current){changed();setMedia(current=>[...current,...selected].slice(0,10));}
    }catch{if(version===scope.current)Alert.alert(t("common.error"),t("chatUi.tryAgain"));}finally{if(version===scope.current)setSelecting(false);}
  }
  function move(index:number,offset:number){changed();setMedia(current=>{const next=[...current];[next[index],next[index+offset]]=[next[index+offset],next[index]];return next;});}
  async function submit(){if(!user||!channel?.isOwner||publishing.current||!ready||(!content.trim()&&!media.length))return;
    publishing.current=true;setBusy(true);setProgress({phase:"upload",value:0});controller.current=new AbortController();const version=scope.current;
    try {await publishChannelDraft(user.id,channelId,{id:draftId,content,media,pinned,commentsEnabled},profile.fullName||t("chatUi.member"),{signal:controller.current.signal,onProgress:(phase,value)=>{if(version===scope.current)setProgress({phase,value});}});if(version===scope.current)navigation.replace("ChannelDetail",{channelId});}
    catch(error){if(version===scope.current){const code=(error as {code?:string}).code;const key=code==="MEDIA_CANCELLED"?"postPreparationCancelled":code==="MEDIA_UPDATE_REQUIRED"?"postMediaUpdateRequired":code==="MEDIA_TOO_LARGE"?"postMediaTooLarge":code==="MEDIA_PREPARATION_FAILED"?"postPreparationFailed":undefined;Alert.alert(t("channelsRepair.notPublished"),t(key?`chatUi.${key}`:"channelsRepair.retryDraft"));}}
    finally{publishing.current=false;if(version===scope.current)setBusy(false);}
  }
  const disabled=busy||!ready||selecting;
  return <SafeAreaView style={{flex:1,backgroundColor:"#F5F0EB"}}><ChannelHeader title={t("channelComposer.title")} subtitle={channel?.title} onBack={()=>navigation.goBack()}/>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:14,paddingBottom:32}}>
      {draftError?<ActionPill peefit label={t("common.retry")} onPress={()=>setRestore(v=>v+1)}/>:null}
      <TextInput accessibilityLabel={t("channelComposer.caption")} editable={!disabled} maxLength={10000} value={content} onChangeText={value=>{changed();setContent(value);}} multiline placeholder={t("channelComposer.caption")} style={{minHeight:130,padding:16,borderRadius:18,backgroundColor:"#EEE7FF",color:"#1A1A2E",textAlignVertical:"top"}}/>
      <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><ActionPill peefit label={t("channelComposer.photos")} disabled={disabled||media.length>=10} onPress={()=>void pick("image")} secondary/><ActionPill peefit label={t("channelComposer.videos")} disabled={disabled||media.length>=10} onPress={()=>void pick("video")} secondary/><Text>{media.length}/10</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>{media.map((item,index)=><View key={item.id} style={{width:150,marginRight:12,gap:4}}><View style={{height:125,borderRadius:14,overflow:"hidden"}}>{item.type==="image"?<Image source={{uri:item.uri}} style={{width:150,height:125}}/>:<VideoThumbnailPreview uri={item.uri} style={{width:150,height:125}}/>}</View><Text>{index+1}</Text><ActionPill peefit label={t("channelComposer.remove")} accessibilityLabel={`${t("channelComposer.remove")} ${index+1}`} disabled={disabled} onPress={()=>{changed();setMedia(current=>current.filter(row=>row.id!==item.id));}} secondary/><ActionPill peefit label={t("channelComposer.earlier")} accessibilityLabel={`${t("channelComposer.earlier")} ${index+1}`} disabled={disabled||index===0} onPress={()=>move(index,-1)} secondary/><ActionPill peefit label={t("channelComposer.later")} accessibilityLabel={`${t("channelComposer.later")} ${index+1}`} disabled={disabled||index===media.length-1} onPress={()=>move(index,1)} secondary/></View>)}</ScrollView>
      {media.length?<ActionPill peefit label={t("channelComposer.preview")} disabled={busy} onPress={()=>setPreview(!preview)} secondary/>:null}
      {preview?<ChannelPostMedia key={draftId} id={draftId} items={media.map(item=>({type:item.type,uri:item.uri}))} play/>:null}
      <View style={styles.settingRow}><View style={styles.rowCopy}><Text style={styles.rowTitle}>{t("channelComposer.pin")}</Text><Text style={styles.rowSubtitle}>{t("channelComposer.pinHint")}</Text></View><Switch trackColor={{true:"#6B38D4"}} value={pinned} disabled={disabled} onValueChange={value=>{changed();setPinned(value);}}/></View>
      <View style={styles.settingRow}><View style={styles.rowCopy}><Text style={styles.rowTitle}>{t("channelComposer.comments")}</Text><Text style={styles.rowSubtitle}>{t("channelComposer.commentsHint")}</Text></View><Switch trackColor={{true:"#6B38D4"}} value={commentsEnabled} disabled={disabled} onValueChange={value=>{changed();setCommentsEnabled(value);}}/></View>
      {busy?<View style={{gap:8}}><Text accessibilityLiveRegion="polite">{t(progress.phase==="publish"?"common.saving":progress.phase==="prepare"?"chatUi.postPreparingVideo":"chatUi.postUploading")}</Text><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(progress.value*100)}} style={{height:6,backgroundColor:"#E6DDF1",borderRadius:3}}><View style={{height:6,width:`${Math.round(progress.value*100)}%`,backgroundColor:"#6B38D4"}}/></View>{progress.phase!=="publish"?<ActionPill peefit label={t("common.cancel")} onPress={()=>controller.current?.abort()} secondary/>:null}</View>:null}
      <ActionPill peefit label={busy?t("common.sending"):t("channelsRepair.publish")} onPress={()=>void submit()} disabled={disabled||!channel?.isOwner||(!content.trim()&&!media.length)}/>
    </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

export function ChannelRequestsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ChannelRequests">>();
  const channelId = route.params?.channelId ?? "strength-starters";
  const [requests, setRequests] = useState<ChannelJoinRequest[]>([]);

  const load = useCallback(async () => {
    setRequests(await loadChannelJoinRequests(channelId));
  }, [channelId]);

  useFocusEffect(useCallback(() => {
    void load().catch(error => Alert.alert("Channel unavailable", error instanceof Error ? error.message : "Please retry."));
  }, [load]));

  async function resolve(id: string, status: "approved" | "rejected") {
    await resolveChannelJoinRequest(id, status);
    await load();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ChannelHeader title="Join Requests" subtitle="Approve members who fit your space." onBack={() => navigation.goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {requests.length ? requests.map((request) => (
          <View key={request.id} style={styles.requestCard}>
            <View style={styles.requestAvatar}><Text style={styles.requestInitial}>{request.userName[0] ?? "F"}</Text></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>{request.userName}</Text>
              <Text style={styles.requestReason}>{request.reason}</Text>
              <View style={styles.requestActions}>
                <ActionPill label="Reject" icon={<X color={navy} size={15} strokeWidth={2.6} />} onPress={() => resolve(request.id, "rejected")} secondary />
                <ActionPill label="Approve" icon={<Check color="#FFFFFF" size={15} strokeWidth={2.8} />} onPress={() => resolve(request.id, "approved")} />
              </View>
            </View>
          </View>
        )) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No pending requests</Text>
            <Text style={styles.emptyText}>Approval requests will appear here when members apply.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ChannelOwnerDashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ChannelOwnerDashboard">>();
  const { user } = useAuth();
  const channelId = route.params?.channelId ?? "strength-starters";
  const [channel, setChannel] = useState<Channel | null>(null);
  const [requests, setRequests] = useState<ChannelJoinRequest[]>([]);

  useFocusEffect(useCallback(() => {
    void Promise.all([
      loadChannelDetail(channelId, user?.id ?? "local-user"),
      loadChannelJoinRequests(channelId)
    ]).then(([nextChannel, nextRequests]) => {
      setChannel(nextChannel);
      setRequests(nextRequests);
    });
  }, [channelId, user?.id]));

  if (!channel) {
    return <SafeAreaView style={styles.safeArea}><ChannelHeader title="Owner Tools" onBack={() => navigation.goBack()} /></SafeAreaView>;
  }

  const level = getEducatorLevel(channel.memberCount);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ChannelHeader title="Owner Tools" subtitle={channel.title} onBack={() => navigation.goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <LinearGradient colors={["#0A1E3D", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ownerHero}>
          <Text style={styles.ownerLevel}>{level.name}</Text>
          <Text style={styles.ownerTitle}>{formatChannelCount(channel.memberCount)} members</Text>
          <Text style={styles.ownerSubtitle}>{level.remaining ? `${level.remaining} members until ${level.next}` : "Educator badge unlocked. Advanced tools are ready for the next backend pass."}</Text>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${level.progress}%` }]} /></View>
        </LinearGradient>

        <View style={styles.metricGrid}>
          <MetricTile label="Posts" value={String(channel.postCount)} />
          <MetricTile label="Engagement" value={`${channel.engagementScore}%`} />
          <MetricTile label="Requests" value={String(requests.length)} />
        </View>

        <ToolRow icon={<Plus color={blue} size={18} strokeWidth={2.7} />} title="Post to channel" subtitle="Publish text, image, poll, challenge, or pinned announcement." onPress={() => navigation.navigate("ChannelComposer", { channelId })} />
        <ToolRow icon={<UsersRound color={purple} size={18} strokeWidth={2.7} />} title="Review requests" subtitle="Approve or reject members who applied to join." onPress={() => navigation.navigate("ChannelRequests", { channelId })} />
      </ScrollView>
    </SafeAreaView>
  );
}

function ChannelHeader({ title, subtitle, onBack, right }: { title: string; subtitle?: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <View style={styles.header}>
      <IconCircle onPress={onBack} icon={<ChevronLeft color={muted} size={22} strokeWidth={2.7} />} />
      <View style={styles.headerCopy}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ?? <View style={styles.iconSpacer} />}
    </View>
  );
}

function IconCircle({ icon, onPress, dark = false }: { icon: React.ReactNode; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.iconCircle, dark && styles.iconCircleDark, pressed && styles.pressed]}>
      {icon}
    </Pressable>
  );
}

function ChannelListRow({ channel, onPress, onRequests }: { channel: Channel; onPress: () => void; onRequests: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.channelRow, pressed && styles.pressed]}>
      <Image source={{ uri: channel.avatarImage }} style={styles.channelAvatar} />
      <View style={styles.rowCopy}>
        <View style={styles.titleLine}>
          <Text style={styles.rowTitle} numberOfLines={1}>{channel.title}</Text>
          {channel.educatorEligible ? <ShieldCheck color={blue} size={15} strokeWidth={2.6} /> : channel.isVerified ? <BadgeCheck color={blue} size={15} strokeWidth={2.6} /> : null}
        </View>
        <Text style={styles.rowSubtitle} numberOfLines={1}>{channel.handle} - {formatChannelCount(channel.memberCount)} members - {channel.category}</Text>
        <View style={styles.badgeRow}>
          <SmallBadge text={channel.isOwner ? "Owner" : channel.isJoined ? "Joined" : channel.visibility === "approval" ? "Approval" : "Open"} tone={channel.isOwner ? "purple" : channel.isJoined ? "blue" : "green"} />
          {channel.educatorEligible ? <SmallBadge text="Educator" tone="amber" /> : null}
        </View>
      </View>
      {channel.isOwner ? (
        <Pressable accessibilityRole="button" onPress={(event) => {
          event.stopPropagation();
          onRequests();
        }} style={styles.requestChip}>
          <Text style={styles.requestChipText}>Requests</Text>
        </Pressable>
      ) : (
        <ChevronRight color={muted} size={18} strokeWidth={2.5} />
      )}
    </Pressable>
  );
}

function ChannelPostCard({ post, onChanged, onDeleted, onOpen, onImageOpen }: { post: ChannelPost; onChanged: () => void; onDeleted: () => void; onOpen: () => void; onImageOpen: () => void }) {
  const { t } = useTranslation();
  const [optionsRequest,setOptionsRequest]=useState(0);
  return (
    <View style={[styles.postCard,{backgroundColor:"#FFFFFF",borderColor:"#E6DDF1"}]}>
      <View style={styles.postTop}>
        <View style={styles.typeBadge}>
          {post.pinned ? <Pin color={purple} size={13} strokeWidth={2.6} /> : null}
          <Text style={styles.typeBadgeText}>{post.mediaItems?.length ? post.mediaItems.length : post.type}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("channelEngagement.postOptions")} onPress={()=>setOptionsRequest(value=>value+1)} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}}><MoreHorizontal color={muted} size={22}/></Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={onOpen}>{post.authorAvatar?<Image source={{uri:post.authorAvatar}} style={{width:34,height:34,borderRadius:17,marginBottom:8}}/>:null}<Text style={styles.latestCommentName}>{post.authorName || t("chatUi.member")}</Text><Text style={styles.postContent}>{post.content}</Text></Pressable>
      <ChannelPostMedia id={post.id} items={post.mediaItems ?? (post.mediaUrl?[{type:"image",uri:post.mediaUrl}]:[])}/>
      {post.type === "poll" ? (
        <View style={styles.pollBox}>
          {(post.pollOptions ?? ["Yes", "Not yet"]).map((option) => <Text key={option} style={styles.pollOption}>{option}</Text>)}
        </View>
      ) : null}
      <ChannelPostInteractions optionsRequest={optionsRequest} hideOptionsButton post={post} onChanged={onChanged} onDeleted={onDeleted} />
    </View>
  );
}

function CreateChannelSheet({ visible, onClose, onCreate }: { visible: boolean; onClose: () => void; onCreate: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0} style={styles.sheetOverlay}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <Pressable style={styles.sheetCard} onPress={(event) => event.stopPropagation()}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Create</Text>
            <IconCircle onPress={onClose} icon={<X color={muted} size={18} strokeWidth={2.6} />} />
          </View>
          <SheetOption icon={<UsersRound color={blue} size={22} strokeWidth={2.4} />} title="Channel" subtitle="Owner-led posts and member reactions" onPress={onCreate} />
          <SheetOption icon={<ImagePlus color={purple} size={22} strokeWidth={2.4} />} title="Story" subtitle="Share a quick progress update" onPress={() => Alert.alert("Story setup", "Story publishing will be enabled when media storage is connected.")} />
          <SheetOption icon={<Radio color="#EF4444" size={22} strokeWidth={2.4} />} title="Start Live" subtitle="Open live workout experience" onPress={() => Alert.alert("Live setup", "Live publishing will be enabled when creator streaming is connected.")} />
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function SheetOption({ icon, title, subtitle, onPress }: { icon: React.ReactNode; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.sheetOption, pressed && styles.pressed]}>
      <View style={styles.sheetOptionIcon}>{icon}</View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight color={muted} size={18} strokeWidth={2.5} />
    </Pressable>
  );
}

function SelectablePill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.selectPill, selected && styles.selectPillActive, pressed && styles.pressed]}>
      <Text style={[styles.selectPillText, selected && styles.selectPillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function SmallBadge({ text, tone }: { text: string; tone: "blue" | "green" | "purple" | "amber" }) {
  const style = tone === "green" ? styles.badgeGreen : tone === "purple" ? styles.badgePurple : tone === "amber" ? styles.badgeAmber : styles.badgeBlue;
  const textStyle = tone === "green" ? styles.badgeTextGreen : tone === "purple" ? styles.badgeTextPurple : tone === "amber" ? styles.badgeTextAmber : styles.badgeTextBlue;
  return <Text style={[styles.badge, style, textStyle]}>{text}</Text>;
}

function FormLabel({ label }: { label: string }) {
  return <Text style={styles.formLabel}>{label}</Text>;
}

function ActionPill({ label, icon, onPress, secondary = false, disabled = false, peefit = false, accessibilityLabel }: { accessibilityLabel?: string; peefit?: boolean; label: string; icon?: React.ReactNode; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  if (secondary) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionPillSecondary, peefit && {backgroundColor:"#EEE7FF",borderColor:"#E6DDF1"}, disabled && styles.disabled, pressed && styles.pressed]}>
        {icon}
        <Text style={styles.actionPillSecondaryText}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionPill, disabled && styles.disabled, pressed && styles.pressed]}>
      <LinearGradient colors={peefit?["#6B38D4","#8B5CF6"]:[blue, purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionPillGradient}>
        {icon}
        <Text style={styles.actionPillText}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricTile}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function ToolRow({ icon, title, subtitle, onPress }: { icon: React.ReactNode; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.toolRow, pressed && styles.pressed]}>
      <View style={styles.toolIcon}>{icon}</View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight color={muted} size={18} strokeWidth={2.5} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: socialBackground
  },
  header: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.05)",
    backgroundColor: "rgba(255,255,255,0.96)"
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: navy,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23
  },
  headerSubtitle: {
    color: muted,
    marginTop: 1,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  iconCircle: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.84)",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  iconCircleDark: {
    backgroundColor: "rgba(10,30,61,0.28)",
    borderColor: "rgba(255,255,255,0.24)"
  },
  iconSpacer: {
    width: 38
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 110
  },
  contentFlush: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingBottom: 110
  },
  segmented: {
    flexDirection: "row",
    gap: 5,
    padding: 5,
    marginBottom: 14,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  segment: {
    flex: 1,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14
  },
  segmentActive: {
    backgroundColor: navy
  },
  segmentText: {
    color: muted,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  segmentTextActive: {
    color: "#FFFFFF"
  },
  createEntry: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    marginBottom: 16,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: navy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3
  },
  createIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15
  },
  sectionHeader: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    marginBottom: 8
  },
  sectionTitle: {
    color: navy,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  sectionMeta: {
    color: muted,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  channelRow: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    marginBottom: 10,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  channelAvatar: {
    width: 48,
    height: 48,
    borderRadius: 17,
    backgroundColor: "#E8EDF5"
  },
  rowCopy: {
    flex: 1,
    minWidth: 0
  },
  titleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  rowTitle: {
    color: navy,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  rowSubtitle: {
    color: muted,
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 6
  },
  badge: {
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    fontSize: 9,
    fontWeight: "900",
    lineHeight: 12
  },
  badgeBlue: { backgroundColor: "rgba(59,130,246,0.12)" },
  badgeTextBlue: { color: blue },
  badgeGreen: { backgroundColor: "rgba(16,185,129,0.12)" },
  badgeTextGreen: { color: "#059669" },
  badgePurple: { backgroundColor: "rgba(139,92,246,0.13)" },
  badgeTextPurple: { color: purple },
  badgeAmber: { backgroundColor: "rgba(245,158,11,0.14)" },
  badgeTextAmber: { color: "#B45309" },
  requestChip: {
    minHeight: 30,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  requestChipText: {
    color: blue,
    fontSize: 10,
    fontWeight: "900"
  },
  coverCard: {
    height: 252,
    overflow: "hidden",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    backgroundColor: navy
  },
  coverImage: {
    width: "100%",
    height: "100%"
  },
  coverOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  },
  coverTop: {
    position: "absolute",
    top: 12,
    right: 14,
    left: 14,
    flexDirection: "row",
    justifyContent: "space-between"
  },
  coverBottom: {
    position: "absolute",
    right: 16,
    bottom: 16,
    left: 16,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12
  },
  channelAvatarLarge: {
    width: 66,
    height: 66,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#FFFFFF"
  },
  coverText: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 4
  },
  coverTitle: {
    color: "#FFFFFF",
    flexShrink: 1,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  coverMeta: {
    color: "rgba(255,255,255,0.78)",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "800"
  },
  detailPad: {
    padding: 16
  },
  detailDescription: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19
  },
  channelBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 10
  },
  detailActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    marginBottom: 8
  },
  actionPill: {
    flex: 1,
    minHeight: 42,
    overflow: "hidden",
    borderRadius: 15
  },
  actionPillGradient: {
    flex: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7
  },
  actionPillText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900"
  },
  actionPillSecondary: {
    flex: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)"
  },
  actionPillSecondaryText: {
    color: navy,
    fontSize: 12,
    fontWeight: "900"
  },
  postCard: {
    padding: 14,
    marginBottom: 12,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  postTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#F0F4F8"
  },
  typeBadgeText: {
    color: muted,
    fontSize: 9,
    fontWeight: "900",
    lineHeight: 12,
    textTransform: "uppercase"
  },
  postContent: {
    color: navy,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  postImage: {
    width: "100%",
    height: 178,
    marginTop: 12,
    borderRadius: 18,
    backgroundColor: "#E8EDF5"
  },
  pollBox: {
    gap: 8,
    marginTop: 12
  },
  pollOption: {
    overflow: "hidden",
    padding: 10,
    borderRadius: 14,
    color: navy,
    backgroundColor: "#F8FAFC",
    fontSize: 12,
    fontWeight: "900"
  },
  postActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 12
  },
  postAction: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  postActionText: {
    color: muted,
    fontSize: 11,
    fontWeight: "900"
  },
  latestComment: {
    color: muted,
    marginTop: 8,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17
  },
  latestCommentName: {
    color: navy,
    fontWeight: "900"
  },
  commentBox: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingLeft: 12,
    borderRadius: 999,
    backgroundColor: "#F8FAFC"
  },
  commentInput: {
    flex: 1,
    color: navy,
    fontSize: 12,
    fontWeight: "700",
    paddingVertical: 0
  },
  commentSend: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: navy
  },
  commentsOff: {
    color: muted,
    marginTop: 8,
    fontSize: 11,
    fontWeight: "800"
  },
  input: {
    minHeight: 48,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "#DDE5EF",
    borderRadius: 16,
    color: navy,
    backgroundColor: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "800"
  },
  textArea: {
    minHeight: 104,
    textAlignVertical: "top"
  },
  composerArea: {
    minHeight: 150
  },
  composerImage: {
    width: "100%",
    height: 166,
    marginBottom: 12,
    borderRadius: 18
  },
  composerButtons: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12
  },
  formLabel: {
    color: muted,
    marginBottom: 6,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase"
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14
  },
  selectPill: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.07)"
  },
  selectPillActive: {
    backgroundColor: navy,
    borderColor: navy
  },
  selectPillText: {
    color: muted,
    fontSize: 11,
    fontWeight: "900"
  },
  selectPillTextActive: {
    color: "#FFFFFF"
  },
  settingRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    marginBottom: 12,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  requestCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 12,
    marginBottom: 12,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  requestAvatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#E0EAFF"
  },
  requestInitial: {
    color: blue,
    fontSize: 16,
    fontWeight: "900"
  },
  requestReason: {
    color: "#334155",
    marginTop: 5,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18
  },
  requestActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10
  },
  ownerHero: {
    padding: 18,
    marginBottom: 14,
    borderRadius: 24
  },
  ownerLevel: {
    color: "#BFDBFE",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  ownerTitle: {
    color: "#FFFFFF",
    marginTop: 4,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  ownerSubtitle: {
    color: "rgba(255,255,255,0.78)",
    marginTop: 5,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18
  },
  progressTrack: {
    height: 8,
    overflow: "hidden",
    marginTop: 14,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.22)"
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#7DD3FC"
  },
  metricGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14
  },
  metricTile: {
    flex: 1,
    minHeight: 78,
    justifyContent: "center",
    padding: 12,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  metricValue: {
    color: navy,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  metricLabel: {
    color: muted,
    marginTop: 3,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  toolRow: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    marginBottom: 10,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  toolIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#F0F4F8"
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 180,
    padding: 24,
    borderRadius: 24,
    backgroundColor: "#FFFFFF"
  },
  emptyTitle: {
    color: navy,
    fontSize: 16,
    fontWeight: "900"
  },
  emptyText: {
    color: muted,
    marginTop: 5,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center"
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.35)"
  },
  sheetCard: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    padding: 16,
    paddingTop: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#FFFFFF"
  },
  sheetHandle: {
    width: 42,
    height: 4,
    alignSelf: "center",
    marginBottom: 14,
    borderRadius: 999,
    backgroundColor: "rgba(10,30,61,0.18)"
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8
  },
  sheetTitle: {
    color: navy,
    fontSize: 18,
    fontWeight: "900"
  },
  sheetOption: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8
  },
  sheetOptionIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#F0F4F8"
  },
  fab: {
    position: "absolute",
    right: 18,
    bottom: 22,
    width: 50,
    height: 50,
    overflow: "hidden",
    borderRadius: 18,
    shadowColor: blue,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 8
  },
  fabGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  bottomSpace: {
    height: 12
  },
  disabled: {
    opacity: 0.5
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
