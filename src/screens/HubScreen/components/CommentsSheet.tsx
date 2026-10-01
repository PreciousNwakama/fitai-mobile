import { MaterialIcons } from "@expo/vector-icons";
import { Heart, ImagePlus, MessageCircle } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { HubComment, HubPost } from "../hooks/useHubData";

type DisplayComment = HubComment & { likes: number; liked: boolean };
type Props = {
  post: HubPost | null;
  currentUser: { id?: string; name: string; avatar?: string };
  onClose: () => void;
  onAddComment?: (text: string, parentId?: string) => Promise<void>;
  onLikeComment?: (commentId: string) => Promise<void>;
};

const reactions = ["❤️", "🙌", "🔥", "👏", "🥹", "😍", "😮", "😂"];

export function CommentsSheet({ post, currentUser, onClose, onAddComment, onLikeComment }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<DisplayComment | null>(null);
  const [sending, setSending] = useState(false);
  const [comments, setComments] = useState<DisplayComment[]>([]);
  const inputRef = useRef<TextInput>(null);
  const closedRef = useRef(false);

  useEffect(() => {
    closedRef.current = false;
    setExpanded(false); setDraft(""); setReplyTo(null);
    setComments((post?.commentItems ?? []).map((comment) => ({ ...comment, likes: comment.likes ?? 0, liked: Boolean(comment.liked) })));
  }, [post?.id, post?.commentItems]);

  const close = useCallback(() => { if (!closedRef.current) { closedRef.current = true; onClose(); } }, [onClose]);
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy < -45) setExpanded(true);
      else if (gesture.dy > 110 && !expanded) close();
      else if (gesture.dy > 45) setExpanded(false);
    }
  }), [close, expanded]);

  const roots = comments.filter((comment) => !comment.parentCommentId);
  const submit = async (supplied?: string) => {
    const text = (supplied ?? draft).trim();
    if (!text || sending) return;
    const parentId = replyTo?.parentCommentId ?? replyTo?.id;
    const optimistic: DisplayComment = { id: `pending-${Date.now()}`, userId: currentUser.id, authorName: currentUser.name, avatarUrl: currentUser.avatar, text, createdAt: new Date().toISOString(), parentCommentId: parentId, likes: 0, liked: false };
    setComments((current) => [...current, optimistic]); setDraft(""); setReplyTo(null); setSending(true);
    try { await onAddComment?.(text, parentId); }
    catch { setComments((current) => current.filter((item) => item.id !== optimistic.id)); Alert.alert("Comment not sent", "Please check your connection and try again."); }
    finally { setSending(false); }
  };
  const like = async (comment: DisplayComment) => {
    setComments((current) => current.map((item) => item.id === comment.id ? { ...item, liked: !item.liked, likes: Math.max(0, item.likes + (item.liked ? -1 : 1)) } : item));
    if (comment.id.startsWith("pending-")) return;
    try { await onLikeComment?.(comment.id); }
    catch { setComments((current) => current.map((item) => item.id === comment.id ? comment : item)); }
  };
  const reply = (comment: DisplayComment) => { setReplyTo(comment); setDraft(""); requestAnimationFrame(() => inputRef.current?.focus()); };

  if (!post) return null;
  const drawerHeight = expanded ? height - Math.max(insets.top, 12) : Math.min(height * 0.67, 650);
  return <Modal transparent visible animationType="slide" statusBarTranslucent onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={s.overlay}>
      <Pressable style={s.backdrop} onPress={close} />
      <View style={[s.drawer, { height: drawerHeight, paddingBottom: Math.max(insets.bottom, 10) }]}>
        <View {...drag.panHandlers} style={s.dragArea} accessibilityRole="adjustable" accessibilityLabel="Comments drawer. Swipe up to expand or down to close."><View style={s.grabber} /><Text style={s.title}>Comments</Text></View>
        <ScrollView style={s.list} contentContainerStyle={s.listContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" nestedScrollEnabled showsVerticalScrollIndicator={false}>
          {!roots.length ? <View style={s.empty}><MessageCircle color="#6D35DB" size={34} /><Text style={s.emptyTitle}>Start the conversation</Text><Text style={s.emptyText}>Be the first to leave a comment.</Text></View> : null}
          {roots.map((comment) => <CommentThread key={comment.id} comment={comment} replies={comments.filter((item) => item.parentCommentId === comment.id)} onLike={like} onReply={reply} />)}
        </ScrollView>
        <View style={s.composerDock}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.reactions} keyboardShouldPersistTaps="always">{reactions.map((emoji) => <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`Comment ${emoji}`} onPress={() => void submit(emoji)} style={s.reaction}><Text style={s.emoji}>{emoji}</Text></Pressable>)}</ScrollView>
          {replyTo ? <View style={s.replyBanner}><Text numberOfLines={1} style={s.replyBannerText}>Replying to {replyTo.authorHandle || replyTo.authorName}</Text><Pressable onPress={() => setReplyTo(null)}><Text style={s.cancel}>Cancel</Text></Pressable></View> : null}
          <View style={s.composerRow}><Avatar name={currentUser.name} uri={currentUser.avatar} size={38} /><View style={s.inputShell}>
            <TextInput ref={inputRef} value={draft} onChangeText={setDraft} placeholder={replyTo ? `Reply to ${replyTo.authorHandle || replyTo.authorName}...` : `Add a comment for ${post.author}...`} placeholderTextColor="#8D8794" style={s.input} returnKeyType="send" onSubmitEditing={() => void submit()} />
            <Pressable accessibilityLabel="Add photo to comment" onPress={() => Alert.alert("Photo comments", "Photo comments need a media-storage update and are not enabled yet.")} style={s.composerIcon}><ImagePlus color="#1D1928" size={21} /></Pressable>
            <Pressable accessibilityLabel="Add GIF reaction" onPress={() => setDraft((value) => `${value}${value ? " " : ""}🎞️`)} style={s.composerIcon}><MaterialIcons name="gif-box" color="#1D1928" size={24} /></Pressable>
            <Pressable accessibilityLabel="Send encouragement" onPress={() => setDraft((value) => `${value}${value ? " " : ""}🎁`)} style={s.composerIcon}><MaterialIcons name="card-giftcard" color="#1D1928" size={21} /></Pressable>
            {draft.trim() ? <Pressable accessibilityLabel="Post comment" disabled={sending} onPress={() => void submit()} style={s.post}><Text style={s.postText}>{sending ? "..." : "Post"}</Text></Pressable> : null}
          </View></View>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

function CommentThread({ comment, replies, onLike, onReply }: { comment: DisplayComment; replies: DisplayComment[]; onLike: (value: DisplayComment) => void; onReply: (value: DisplayComment) => void }) {
  const [showReplies, setShowReplies] = useState(false);
  return <View style={s.thread}><View style={s.mainRow}><Avatar name={comment.authorName} uri={comment.avatarUrl} size={42} /><View style={s.textColumn}><Text style={s.meta}><Text style={s.user}>{comment.authorHandle || comment.authorName}</Text>  {age(comment.createdAt)}</Text><Text style={s.commentText}>{comment.text}</Text><Pressable onPress={() => onReply(comment)} hitSlop={8}><Text style={s.replyAction}>Reply</Text></Pressable></View><LikeButton comment={comment} onPress={onLike} /></View>
    {replies.length ? <Pressable onPress={() => setShowReplies((value) => !value)} style={s.viewReplies}><View style={s.replyLine} /><Text style={s.viewRepliesText}>{showReplies ? "Hide replies" : `View ${replies.length} ${replies.length === 1 ? "reply" : "more replies"}`}</Text></Pressable> : null}
    {showReplies ? replies.map((item) => <View key={item.id} style={s.replyRow}><Avatar name={item.authorName} uri={item.avatarUrl} size={32} /><View style={s.textColumn}><Text style={s.meta}><Text style={s.user}>{item.authorHandle || item.authorName}</Text>  {age(item.createdAt)}</Text><Text style={s.commentText}>{item.text}</Text><Pressable onPress={() => onReply(item)}><Text style={s.replyAction}>Reply</Text></Pressable></View><LikeButton comment={item} onPress={onLike} small /></View>) : null}
  </View>;
}
function LikeButton({ comment, onPress, small }: { comment: DisplayComment; onPress: (value: DisplayComment) => void; small?: boolean }) { return <Pressable accessibilityRole="button" accessibilityLabel={comment.liked ? "Unlike comment" : "Like comment"} onPress={() => void onPress(comment)} style={s.like}><Heart size={small ? 18 : 22} color={comment.liked ? "#F43F5E" : "#716A79"} fill={comment.liked ? "#F43F5E" : "transparent"} />{comment.likes ? <Text style={s.likeCount}>{comment.likes}</Text> : null}</Pressable>; }
function Avatar({ name, uri, size }: { name: string; uri?: string; size: number }) { return <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }]}>{uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%", borderRadius: size / 2 }} /> : <Text style={s.avatarText}>{name.slice(0, 1).toUpperCase()}</Text>}</View>; }
function age(value: string) { const seconds = Math.max(1, Math.floor((Date.now() - Date.parse(value)) / 1000)); return seconds < 60 ? `${seconds}s` : seconds < 3600 ? `${Math.floor(seconds / 60)}m` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h` : `${Math.floor(seconds / 86400)}d`; }

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" }, backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(16,12,24,0.42)" }, drawer: { backgroundColor: "#FCFAFD", borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden", elevation: 18 }, dragArea: { minHeight: 76, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderBottomColor: "#ECE7F0" }, grabber: { position: "absolute", top: 11, width: 54, height: 5, borderRadius: 3, backgroundColor: "#B9B1C1" }, title: { color: "#1D1928", fontFamily: "ManropeExtraBold", fontSize: 19 }, list: { flex: 1 }, listContent: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 22 }, empty: { alignItems: "center", paddingTop: 58 }, emptyTitle: { marginTop: 12, color: "#1D1928", fontFamily: "ManropeExtraBold", fontSize: 18 }, emptyText: { marginTop: 5, color: "#716A79", fontFamily: "BeVietnamPro", fontSize: 13 }, thread: { marginBottom: 20 }, mainRow: { flexDirection: "row", alignItems: "flex-start", gap: 11 }, replyRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginLeft: 52, marginTop: 15 }, avatar: { backgroundColor: "#E9DEFF", alignItems: "center", justifyContent: "center", overflow: "hidden" }, avatarText: { color: "#6D35DB", fontFamily: "ManropeExtraBold", fontSize: 14 }, textColumn: { flex: 1 }, meta: { color: "#7F7886", fontFamily: "BeVietnamPro", fontSize: 12 }, user: { color: "#1D1928", fontFamily: "BeVietnamProBold" }, commentText: { marginTop: 3, color: "#292331", fontFamily: "BeVietnamPro", fontSize: 15, lineHeight: 21 }, replyAction: { marginTop: 7, color: "#716A79", fontFamily: "BeVietnamProBold", fontSize: 12 }, like: { width: 38, minHeight: 43, alignItems: "center", justifyContent: "center" }, likeCount: { marginTop: 2, color: "#716A79", fontFamily: "BeVietnamPro", fontSize: 10 }, viewReplies: { marginLeft: 53, marginTop: 12, flexDirection: "row", alignItems: "center", gap: 10 }, replyLine: { width: 38, height: 1, backgroundColor: "#D7D1DC" }, viewRepliesText: { color: "#716A79", fontFamily: "BeVietnamProBold", fontSize: 12 }, composerDock: { borderTopWidth: 1, borderTopColor: "#E7E1EB", backgroundColor: "#FCFAFD" }, reactions: { paddingHorizontal: 13, paddingVertical: 9, gap: 12 }, reaction: { width: 34, height: 34, alignItems: "center", justifyContent: "center" }, emoji: { fontSize: 24 }, replyBanner: { marginHorizontal: 15, marginBottom: 7, paddingHorizontal: 12, height: 32, borderRadius: 9, backgroundColor: "#F0EAFA", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, replyBannerText: { flex: 1, color: "#6D35DB", fontFamily: "BeVietnamProBold", fontSize: 11 }, cancel: { color: "#6D35DB", fontFamily: "BeVietnamProBold", fontSize: 11 }, composerRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 14, paddingBottom: 10 }, inputShell: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D9D2DF", flexDirection: "row", alignItems: "center", paddingLeft: 15, paddingRight: 6 }, input: { flex: 1, color: "#1D1928", fontFamily: "BeVietnamPro", fontSize: 13, paddingVertical: 10 }, composerIcon: { width: 34, height: 40, alignItems: "center", justifyContent: "center" }, post: { paddingHorizontal: 9, height: 36, justifyContent: "center" }, postText: { color: "#6D35DB", fontFamily: "BeVietnamProBold", fontSize: 12 }
});
