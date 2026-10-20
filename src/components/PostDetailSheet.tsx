import { commentDeletionIds } from "../utils/commentDeletion";
import type { PostMediaItem } from "../utils/communityPostMedia";
import { mergeFollow, requestFollow, subscribeFollows } from "../services/FollowService";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Share, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import { addCommunityComment, deleteCommunityComment, deleteCommunityPost, editCommunityComment, loadAuthorizedCommunityPost, repostCommunityPost, setCommunityCommentLike, setCommunityCommentPinned } from "../data/community";
import { mergePostLikes, readPostLikes, requestPostLike, subscribePostLikes } from "../services/PostLikeService";
import { savedPostState, setSavedPost, subscribeSavedPosts } from "../services/SavedPostService";
import { CommunityPostCard } from "../screens/HubScreen/components/CommunityPostCard";
import { CommentsSheet } from "../screens/HubScreen/components/CommentsSheet";
import { VideoFeedViewer } from "../screens/HubScreen/components/VideoFeedViewer";
import type { HubPost } from "../screens/HubScreen/hooks/useHubData";
import { CommentLikeIntents } from "../utils/commentLikes";
import { reelMediaKey } from "../utils/reelPlayback";

export function PostDetailSheet({ postId, onClose, onDeleted }: { postId?: string; onClose: () => void; onDeleted?: () => void }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [post, setPost] = useState<HubPost | null>(null);
  const [loadedOwner, setLoadedOwner] = useState<string>();
  const [loading, setLoading] = useState(false), [error, setError] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false), [video, setVideo] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const [muted, setMuted] = useState(true);
  const [image, setImage] = useState<PostMediaItem>();
  const generation = useRef(0), scope = useRef({ postId, owner: user?.id });
  scope.current = { postId, owner: user?.id };
  const deletedComments=useRef({postId,owner:user?.id,ids:new Set<string>()});
  if(deletedComments.current.postId!==postId||deletedComments.current.owner!==user?.id)deletedComments.current={postId,owner:user?.id,ids:new Set<string>()};
  const commentLikes = useRef<CommentLikeIntents | null>(null);
  const refresh = useCallback(async () => {
    const owner = user?.id;
    if (!postId || !owner || scope.current.postId !== postId || scope.current.owner !== owner) return;
    const version = ++generation.current;
    setLoading(true); setError(false);
    try {
      const value = await loadAuthorizedCommunityPost(postId, owner);
      const engagement = value ? await readPostLikes(owner, [value.id]) : undefined;
      if (version !== generation.current) return;
      const comments=value?.comments.filter(item=>!deletedComments.current.ids.has(item.id)&&!deletedComments.current.ids.has(item.parentCommentId??""))??[];
      setLoadedOwner(owner);
      setPost(value ? { id: value.id, feedKey: value.id, author: value.authorName, authorId: value.userId, authorHandle: value.authorHandle, avatar: value.avatarUrl, time: value.createdAt, category: value.category, title: value.title, body: value.body, likes: engagement?.get(value.id)?.likes ?? value.likes, liked: engagement?.get(value.id)?.liked ?? value.liked, comments: comments.length, commentItems: comments, saved: value.saved, reposted: value.reposted, mediaItems: value.mediaItems, isPremium: value.isPremium, location: value.location, followingAuthor: value.followingAuthor } : null);
    } catch { if (version === generation.current) { setPost(null); setError(true); } }
    finally { if (version === generation.current) setLoading(false); }
  }, [postId, user?.id]);
  useEffect(() => {
    setPost(null); setCommentsOpen(false); setVideo(null); setImage(undefined);
    commentLikes.current = new CommentLikeIntents(() => redraw(value => value + 1), () => Alert.alert(t("common.error")));
    void refresh();
    return () => { generation.current++; commentLikes.current = null; };
  }, [refresh, t]);
  useEffect(() => {
    const owner = user?.id;
    const offLike = subscribePostLikes(account => { if (account === owner) redraw(value => value + 1); });
    const offSave = subscribeSavedPosts((account, id, saved, kind) => { if (kind && kind !== "post") return; if (account === owner && id === postId) setPost(current => current ? { ...current, saved } : current); });
    const offFollow = subscribeFollows(account => { if (account === owner) redraw(value => value + 1); });
    return () => { offLike(); offSave(); offFollow(); };
  }, [postId, user?.id]);
  const assertOwner = async () => {
    const owner = user?.id;
    if (scope.current.postId !== postId || scope.current.owner !== owner || !supabase || (await supabase.auth.getUser()).data.user?.id !== owner || !owner) throw new Error("Account changed");
  };
  const displayed = post && user && loadedOwner === user.id && post.id === postId ? { ...mergePostLikes(user.id, [post])[0], followingAuthor: post.authorId ? mergeFollow(user.id, post.authorId, Boolean(post.followingAuthor)).following : post.followingAuthor, saved: savedPostState(user.id, post.id, Boolean(post.saved)), commentItems: commentLikes.current?.merge(post.commentItems ?? []) ?? post.commentItems } : null;
  const like = () => { if (displayed && user) requestPostLike(user.id, displayed, !displayed.liked, () => { if (scope.current.owner === user.id) Alert.alert(t("common.error")); }); };
  const save = () => { if (displayed && user) void setSavedPost(user.id, displayed.id, !displayed.saved, Boolean(displayed.saved)).catch(() => { if (scope.current.owner === user.id) Alert.alert(t("savedPosts.failed")); }); };
  const share = async () => { if (displayed) await Share.share({ message: displayed.body }); };
  const repost = () => { if (displayed) void assertOwner().then(() => repostCommunityPost(displayed.id, user?.user_metadata?.full_name ?? displayed.author)).then(refresh).catch(() => Alert.alert(t("common.error"))); };
  const follow = () => {
    if (!displayed?.authorId || !user || !post) return;
    const owner = user.id, target = displayed.authorId;
    requestFollow(owner, target, Boolean(post.followingAuthor), !displayed.followingAuthor, () => { if (scope.current.owner === owner && scope.current.postId === postId) Alert.alert(t("common.error"), t("socialActions.failed")); });
  };
  const more = () => {
    if (!displayed || displayed.authorId !== user?.id) return;
    Alert.alert(t("community.deletePost"), t("community.deletePostConfirm"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("common.delete"), style: "destructive", onPress: () => { void assertOwner().then(() => deleteCommunityPost(displayed.id)).then(() => { onDeleted?.(); onClose(); }).catch(() => Alert.alert(t("common.error"))); } }]);
  };
  const author = () => { if (displayed?.authorId) { onClose(); navigation.navigate("UserProfile", { userId: displayed.authorId }); } };
  const videos = displayed?.mediaItems?.flatMap((item, index) => item.type === "video" ? [{ ...displayed, feedKey: reelMediaKey(displayed.id, index), media: item, mediaItems: [item] }] : []) ?? [];
  return <Modal visible={Boolean(postId)} animationType="slide" onRequestClose={onClose}>
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F0EB" }}>
      <Pressable accessibilityRole="button" onPress={onClose} style={{ padding: 18 }}><Text style={{ color: "#6B38D4" }}>{t("common.close")}</Text></Pressable>
      <ScrollView contentContainerStyle={{ padding: 16 }}>{loading ? <ActivityIndicator /> : displayed ? <CommunityPostCard onFollow={follow} post={displayed} avatarUri={displayed.avatar} inlineVideoMuted={muted} onInlineVideoMutedChange={setMuted} onLike={like} onDoubleTap={like} onImagePress={setImage} onSave={save} showMore={displayed.authorId === user?.id} onMore={more} onAuthorPress={author} onComments={() => setCommentsOpen(true)} onRepost={repost} onShare={() => void share()} onLocationPress={() => { if (displayed.location) { onClose(); navigation.navigate("GymFinder", { location: displayed.location }); } }} onVideoPress={setVideo} /> : <Text>{t(error ? "common.error" : "savedPosts.unavailable")}</Text>}
        {error ? <Pressable accessibilityRole="button" onPress={() => void refresh()} style={{ padding: 16 }}><Text>{t("common.retry")}</Text></Pressable> : null}
      </ScrollView>
      <CommentsSheet post={commentsOpen ? displayed : null} currentUser={{ id: user?.id, name: user?.user_metadata?.full_name ?? t("savedPosts.member") }} onClose={() => setCommentsOpen(false)} onAddComment={async (text, parentId) => { await assertOwner(); const result = await addCommunityComment(postId!, user?.user_metadata?.full_name ?? t("savedPosts.member"), text, parentId); await refresh(); return result.comment; }} onLikeComment={async (id, desired) => { const comment = displayed?.commentItems?.find(value => value.id === id); if (comment && user) commentLikes.current?.request(comment, desired, (target, liked) => setCommunityCommentLike(target, liked, user.id)); }} onEditComment={async (id, text) => { await assertOwner(); await editCommunityComment(id, text); await refresh(); }} onDeleteComment={async id => {
        const owner=user?.id,target=postId;await assertOwner();
        const ids=commentDeletionIds(displayed?.commentItems??[],id);
        await deleteCommunityComment(id,target!,owner);
        if(scope.current.owner!==owner||scope.current.postId!==target)return;
        for(const removed of ids){deletedComments.current.ids.add(removed);commentLikes.current?.forget(removed);}
        setPost(current=>{if(!current||current.id!==target)return current;const comments=(current.commentItems??[]).filter(item=>!ids.has(item.id));return{...current,commentItems:comments,comments:comments.length};});
      }} onPinComment={async (id, pinned) => { await assertOwner(); await setCommunityCommentPinned(id, postId!, pinned); await refresh(); }} />
      <Modal visible={Boolean(image)} onRequestClose={() => setImage(undefined)}><SafeAreaView style={{ flex: 1, backgroundColor: "#151321" }}><Pressable accessibilityRole="button" onPress={() => setImage(undefined)} style={{ padding: 18 }}><Text style={{ color: "white" }}>{t("common.close")}</Text></Pressable>{image ? <Image source={{ uri: image.uri }} resizeMode="contain" style={{ flex: 1 }} /> : null}</SafeAreaView></Modal>
      <VideoFeedViewer visible={Boolean(video)} posts={videos} initialPostId={video} currentUserId={user?.id} pausedByOverlay={commentsOpen} onClose={() => setVideo(null)} onLike={like} onComments={() => setCommentsOpen(true)} onRepost={repost} onShare={share} onSave={save} onFollow={follow} showOptions={displayed?.authorId === user?.id} onMore={more} onAuthorPress={author} />
    </SafeAreaView>
  </Modal>;
}
