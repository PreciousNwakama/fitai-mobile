import { Bookmark, Heart, MessageCircle, Play, Repeat2, Send } from "lucide-react-native";
import { Image, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";

export function CommunityPostCard({ post, onLike, onSave, onAuthorPress, onComments, onRepost, onShare }: { post: HubPost; onLike: () => void; onSave: () => void; onAuthorPress?: () => void; onComments?: () => void; onRepost?: () => void; onShare: () => void }) {
  return <View style={styles.card}>
    <View style={styles.postHeader}><Pressable onPress={onAuthorPress} style={styles.avatar}><Text style={styles.avatarText}>{post.author.slice(0, 1)}</Text></Pressable><Pressable onPress={onAuthorPress} style={styles.postMeta}><Text style={styles.author}>{post.author}</Text><Text style={styles.time}>{post.time}</Text></Pressable><Text style={styles.category}>{post.category}</Text></View>
    <Text style={styles.postTitle}>{post.title}</Text><Text style={styles.postBody}>{post.body}</Text>
    {post.media?.type === "image" ? <Image source={{ uri: post.media.uri }} style={styles.postMedia} resizeMode="cover" /> : null}
    {post.media?.type === "video" ? <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.postMedia}><View style={styles.videoMedia}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.primary, fontSize: 21, marginLeft: 3 }}>▶</Text></View><Text style={{ color: "#fff", fontFamily: "BeVietnamProBold", fontSize: 11, marginTop: 8 }}>Workout preview · 08:24</Text></View></LinearGradient> : null}
    <View style={styles.postActions}>
      <Pressable onPress={onLike} style={styles.postAction}><Heart color={post.liked ? "#F87171" : colors.muted} fill={post.liked ? "#F87171" : "transparent"} size={18} /><Text style={styles.postActionText}>{post.likes}</Text></Pressable>
      <Pressable onPress={onComments} style={styles.postAction}><MessageCircle color={colors.muted} size={18} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable>
      <Pressable onPress={onRepost} style={styles.postAction}><Repeat2 color={colors.muted} size={18} /><Text style={styles.postActionText}>Repost</Text></Pressable>
      <Pressable onPress={onSave} style={[styles.postAction, { marginLeft: "auto" as any }]}><Bookmark color={post.saved ? colors.primary : colors.muted} fill={post.saved ? colors.primary : "transparent"} size={18} /></Pressable>
      <Pressable onPress={onShare} style={styles.postAction}><Send color={colors.muted} size={17} /></Pressable>
    </View>
  </View>;
}
