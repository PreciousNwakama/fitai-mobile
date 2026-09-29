import { Bookmark, Heart, MapPin, Maximize2, MessageCircle, Minimize2, Navigation, Play, Repeat2, Send } from "lucide-react-native";
import { Image, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";
import { useEffect, useRef, useState } from "react";
import { recordPremiumPostView } from "../../../data/community";

export function CommunityPostCard({ post, onLike, onSave, onAuthorPress, onComments, onRepost, onShare, onLocationPress, avatarUri, onDoubleTap }: { post: HubPost; onLike: () => void; onSave: () => void; onAuthorPress?: () => void; onComments?: () => void; onRepost?: () => void; onShare: () => void; onLocationPress?: () => void; avatarUri?: string; onDoubleTap?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [videoExpanded, setVideoExpanded] = useState(false);
  const lastTap = useRef(0);
  const handleTap = () => { const now = Date.now(); if (now - lastTap.current < 320) onDoubleTap?.(); lastTap.current = now; };
  const bodyLong = post.body.length > 145;
  const handle = post.authorHandle;
  useEffect(() => { if (post.isPremium) void recordPremiumPostView(post.id, post.authorId); }, [post.authorId, post.id, post.isPremium]);
  return <Pressable onPress={handleTap}><View style={styles.card}>
    <View style={styles.postHeader}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.avatar}>{avatarUri ? <Image source={{ uri: avatarUri }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{post.author.slice(0, 1)}</Text>}</Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.postMeta}><Text style={styles.author}>{post.author}</Text><Text style={styles.time}>{handle ? `${handle} · ${post.time}` : post.time}</Text></Pressable><Text style={styles.category}>{post.category}</Text></View>
    {post.body ? <Text numberOfLines={bodyLong && !expanded ? 3 : undefined} style={styles.postBody}>{post.body}</Text> : null}{bodyLong ? <Pressable onPress={() => setExpanded((value) => !value)}><Text style={styles.moreText}>{expanded ? "Show less" : "...more"}</Text></Pressable> : null}
    {post.location ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.location.label ?? "shared location"} in Gym Finder`} onPress={onLocationPress} style={{ marginTop: 12, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "#DCCFF8", backgroundColor: "#F5F0FF" }}><LinearGradient colors={["#EEE5FF", "#E8F7F3"]} style={{ height: 92, alignItems: "center", justifyContent: "center" }}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><MapPin color="#fff" size={23} fill="#fff" /></View></LinearGradient><View style={{ padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.author}>{post.location.label ?? "Shared location"}</Text><Text numberOfLines={2} style={styles.sectionSub}>{post.location.address ?? `${post.location.latitude.toFixed(5)}, ${post.location.longitude.toFixed(5)}`}</Text></View><Navigation color={colors.primary} size={19} /></View></Pressable> : null}
    {post.media?.type === "image" ? <Image source={{ uri: post.media.uri }} style={styles.postMedia} resizeMode="cover" /> : null}
    {post.media?.type === "video" ? <Pressable onPress={() => setVideoExpanded((value) => !value)}><LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={[styles.postMedia, videoExpanded && styles.postMediaExpanded]}><View style={styles.videoMedia}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" }}><Play color={colors.primary} size={21} fill={colors.primary} /></View><Text style={{ color: "#fff", fontFamily: "BeVietnamProBold", fontSize: 11, marginTop: 8 }}>Video post</Text><View style={styles.videoExpandIcon}>{videoExpanded ? <Minimize2 color="#fff" size={15} /> : <Maximize2 color="#fff" size={15} />}</View></View></LinearGradient></Pressable> : null}
    <View style={styles.postActions}>
      <Pressable onPress={onLike} style={styles.postAction}><Heart color={post.liked ? "#F87171" : colors.muted} fill={post.liked ? "#F87171" : "transparent"} size={18} /><Text style={styles.postActionText}>{post.likes}</Text></Pressable>
      <Pressable onPress={onComments} style={styles.postAction}><MessageCircle color={colors.muted} size={18} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable>
      <Pressable onPress={onRepost} style={styles.postAction}><Repeat2 color={colors.muted} size={18} /><Text style={styles.postActionText}>Repost</Text></Pressable>
      <Pressable onPress={onSave} style={[styles.postAction, { marginLeft: "auto" as any }]}><Bookmark color={post.saved ? colors.primary : colors.muted} fill={post.saved ? colors.primary : "transparent"} size={18} /></Pressable>
      <Pressable onPress={onShare} style={styles.postAction}><Send color={colors.muted} size={17} /></Pressable>
    </View>
  </View></Pressable>;
}
