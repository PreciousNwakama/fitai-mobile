import {onPublicationResult} from "../../../services/PublicationQueueService";
import { commentDeletionIds } from "../../../utils/commentDeletion";
import {loadChannelUnreadTotal,subscribeChannelInbox} from "../../../services/ChannelInboxService";
import { mergePostLikes, postLikeVersion, requestPostLike, subscribePostLikes } from "../../../services/PostLikeService";
import { savedPostState, setSavedPost, subscribeSavedPosts } from "../../../services/SavedPostService";
import i18n from "../../../i18n";
import { CommentLikeIntents } from "../../../utils/commentLikes";
import { Alert } from "react-native";
import { chatT } from "../../../utils/chatLocalization";
import type { PostMediaItem } from "../../../utils/communityPostMedia";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../../data/auth";
import { hubRelease } from "../../../config/hubRelease";
import { addCommunityComment, createCommunityPost, createCommunityStory, deleteCommunityComment, deleteCommunityPost, editCommunityComment, getViewedCommunityStoryIds, loadCommunityPosts, loadCommunityStories, markCommunityStoryViewed, repostCommunityPost, setCommunityCommentPinned, setCommunityCommentLike, type CommunityPost, type CommunityStory } from "../../../data/community";
import type { AudienceSelection } from "../../../data/privacy";
import { supabase } from "../../../lib/supabase";
import type { SharedLocation } from "../../../services/LocationSharingService";
import { loadDirectThreads } from "../../../services/MessagingService";
import { clearPostFeedback, reportCommunityPost, setPostFeedback, type PostFeedbackSignal, type PostReportReason } from "../../../services/PostInteractionService";
import { mergeFollow, requestFollow, subscribeFollows } from "../../../services/FollowService";

export type HubComment = { id: string; userId?: string; authorName: string; authorHandle?: string; avatarUrl?: string; text: string; createdAt: string; parentCommentId?: string; likes?: number; liked?: boolean; pinned?: boolean; pinnedAt?: string };
export type HubPost = { id: string; feedKey?: string; author: string; authorId?: string; authorHandle?: string; time: string; category: string; title: string; body: string; likes: number; comments: number; liked?: boolean; saved?: boolean; reposted?: boolean; repostedById?: string; repostedByName?: string; repostedByHandle?: string; repostedAt?: string; avatar?: string; mediaItems?: PostMediaItem[]; media?: PostMediaItem; audience?: AudienceSelection; commentItems?: HubComment[]; isPremium?: boolean; location?: SharedLocation; followingAuthor?: boolean; feedback?: PostFeedbackSignal; visibilitySource?: "following" | "friend" | "category" | "repost" | "author_interest" | "community" };
export type HubThread = { id: string; name: string; role: string; message: string; unread: number; group?: boolean; avatar?: string; otherUserId?: string };
export type HubStory = { batchId?: string; frameIndex?: number; durationMs?: number; id: string; userId: string; userName: string; avatar?: string; createdAt: number; mediaType: "image" | "video"; uri: string; mediaStoragePath?: string; caption?: string; viewed?: boolean; audience?: AudienceSelection; sharedPostId?:string; sharedPost?: HubPost };
export type HubCreator = { id: string; name: string; category: string; avatar?: string; verified: boolean };

const day = 24 * 60 * 60 * 1000;
function activeStories(stories: HubStory[]) { return stories.filter((story) => Date.now() - story.createdAt < day); }
function formatTime(value: string) { const minutes = Math.max(1, Math.round((Date.now() - Date.parse(value)) / 60000)); return minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : `${Math.round(minutes / 1440)}d ago`; }
function isVideoUri(uri?: string) { return Boolean(uri && /\.(mp4|mov|m4v)(?:\?|$)/i.test(uri)); }
export function inferCategory(body: string): "Recipes" | "Workouts" | "Nutrition" | "Motivation" | "General" {
  const tags = new Set(Array.from(body.toLowerCase().matchAll(/#([\p{L}\p{N}_-]+)/gu), (match) => match[1]));
  if (["recipe", "recipes", "cooking"].some((tag) => tags.has(tag))) return "Recipes";
  if (["workout", "workouts", "fitness", "gym", "training"].some((tag) => tags.has(tag))) return "Workouts";
  if (["nutrition", "food", "meal", "meals"].some((tag) => tags.has(tag))) return "Nutrition";
  if (["motivation", "progress", "mindset"].some((tag) => tags.has(tag))) return "Motivation";
  return "General";
}
function mapPost(post: CommunityPost): HubPost { const authorId = post.userId; return { id: post.id, feedKey: post.feedKey, author: post.authorName, authorId, authorHandle: post.authorHandle ? (post.authorHandle.startsWith("@") ? post.authorHandle : `@${post.authorHandle}`) : undefined, time: formatTime(post.createdAt), category: post.category, title: post.title, body: post.body, likes: post.likes, comments: post.comments.length, liked: post.liked, saved: post.saved, reposted: post.reposted, repostedById: post.repostedById, repostedByName: post.repostedByName, repostedByHandle: post.repostedByHandle, repostedAt: post.repostedAt, avatar: post.avatarUrl, mediaItems: post.mediaItems, media: post.imageUrl ? { type: post.mediaType ?? (isVideoUri(post.imageUrl) ? "video" : "image"), uri: post.imageUrl } : undefined, audience: post.audience, commentItems: post.comments, isPremium: post.isPremium, location: post.location, followingAuthor: post.followingAuthor, feedback: post.feedback, visibilitySource: post.repostedById ? "repost" : post.visibilitySource }; }
function mapStory(story: CommunityStory, viewedIds: Set<string>): HubStory { return { batchId: story.batchId, frameIndex: story.frameIndex, durationMs: story.durationMs, id: story.id, userId: story.userId, userName: story.userName, avatar: story.avatarUrl, createdAt: Date.parse(story.createdAt), mediaType: story.mediaType, uri: story.mediaUrl, mediaStoragePath: story.mediaStoragePath, caption: story.caption, sharedPostId:story.sharedPostId, viewed: viewedIds.has(story.id), audience: story.audience, sharedPost: story.sharedPost ? mapPost(story.sharedPost) : undefined }; }

let realtimeInstance=0;
export function useHubData() {
  const { user } = useAuth();
  const [posts, setRawPosts] = useState<HubPost[]>([]);
  const [stories, setStories] = useState<HubStory[]>([]);
  const [threads, setThreads] = useState<HubThread[]>([]);
  const [unreadSnapshot,setUnreadSnapshot]=useState<{account?:string;total?:number}>();
  const unreadChannels=unreadSnapshot?.account===user?.id?unreadSnapshot?.total:undefined;
  const setUnreadChannels=(total?:number)=>setUnreadSnapshot({account:account.current,total});
  const [creators, setCreators] = useState<HubCreator[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commentRevision = useRef(0);
  const saveRevision = useRef(0);
  const account = useRef(user?.id); account.current = user?.id;
  useEffect(()=>onPublicationResult((job,result)=>{if(job.owner!==account.current)return;if(job.payload.kind==='hub'&&Array.isArray(result)){const incoming=result.map(mapPost);setPosts(current=>[...incoming,...current.filter(post=>!incoming.some(p=>p.id===post.id))]);}if(job.payload.kind==='story'&&Array.isArray(result))setStories(result.map(story=>mapStory(story,new Set())));}),[]);
  const postsRef = useRef(posts); postsRef.current = posts;
  const likeOwner = useRef(user?.id);
  const commentLikes = useRef<CommentLikeIntents | null>(null);
  if (!commentLikes.current || likeOwner.current !== user?.id) {
    const owner = user?.id;
    const intents: CommentLikeIntents = new CommentLikeIntents(() => {
      if (account.current !== owner || commentLikes.current !== intents) return;
      commentRevision.current++;
      setRawPosts(current => current.map(post => ({ ...post, commentItems: intents.merge(post.commentItems ?? []) })));
    }, () => { if (account.current === owner && commentLikes.current === intents) Alert.alert(chatT("commentLikeFailed"), chatT("commentLikeRetry")); });
    commentLikes.current = intents; likeOwner.current = owner;
  }
  const deletedComments=useRef(new Set<string>()),deletionOwner=useRef(user?.id);
  const commentDeletes=useRef(new Map<string,Promise<void>>());
  if(deletionOwner.current!==user?.id){deletedComments.current.clear();deletionOwner.current=user?.id;}
  const setPosts = useCallback((value: HubPost[] | ((current: HubPost[]) => HubPost[])) => {
    setRawPosts(current => (typeof value === "function" ? value(current) : value).map(post => ({ ...post, ...(account.current ? mergePostLikes(account.current, [post])[0] : {}), followingAuthor: account.current && post.authorId ? mergeFollow(account.current, post.authorId, Boolean(post.followingAuthor)).following : post.followingAuthor, saved: account.current ? savedPostState(account.current, post.id, Boolean(post.saved)) : false, comments:post.commentItems?post.commentItems.filter(item=>!deletedComments.current.has(item.id)&&!deletedComments.current.has(item.parentCommentId??"" )).length:post.comments, commentItems: commentLikes.current!.merge((post.commentItems ?? []).filter(item=>!deletedComments.current.has(item.id)&&!deletedComments.current.has(item.parentCommentId??""))) })));
  }, []);
  useEffect(() => { setRawPosts([]); saveRevision.current++; }, [user?.id]);
  const pendingDeletes = useRef(new Set<string>());
  const pendingReposts = useRef(new Set<string>());
  const pendingFeedback = useRef(new Set<string>());
  const refresh = useCallback(async () => {
    const owner = user?.id;
    const revision = commentRevision.current;
    const bookmarkRevision = saveRevision.current;
    const likeRevision = owner ? postLikeVersion(owner) : 0;
    setRefreshing(true);
    try {
      const results = await Promise.allSettled([loadCommunityPosts(), loadCommunityStories(), getViewedCommunityStoryIds(user?.id), loadHubThreads(user?.id), user?.id?loadChannelUnreadTotal(user.id):Promise.resolve(0), loadHubCreators()] as const);
      if (account.current !== owner) return;
      const [postResult, storyResult, viewedResult, threadResult, channelResult, creatorResult] = results;
      if (postResult.status === "fulfilled" && revision === commentRevision.current && bookmarkRevision === saveRevision.current && (!owner || likeRevision === postLikeVersion(owner))) setPosts(postResult.value.map(mapPost));
      if (storyResult.status === "fulfilled") setStories((storyResult.value ?? []).map(story => mapStory(story, new Set(viewedResult.status === "fulfilled" ? viewedResult.value : []))));
      if (threadResult.status === "fulfilled") setThreads(threadResult.value);
      if (channelResult.status === "fulfilled") setUnreadChannels(channelResult.value);
      if (creatorResult.status === "fulfilled") setCreators(creatorResult.value);
      setError(postResult.status === "rejected" ? "Posts could not be refreshed. Saved content is still shown. Pull to retry." : null);
    } catch { setError("Community content could not be loaded. Pull to retry."); }
    finally { setRefreshing(false); }
  }, [user?.id]);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  useEffect(()=>setUnreadChannels(undefined),[user?.id]);
  useEffect(() => {
    if (!supabase || !user) return;
    const client = supabase;
    let active=true;
    const scheduleRefresh = () => { if(!active)return;if (refreshTimer.current) clearTimeout(refreshTimer.current); refreshTimer.current = setTimeout(() => { void refresh(); }, 350); };
    const channel = client.channel(`hub-community:${user.id}:${++realtimeInstance}`).on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "user_saves", filter: `user_id=eq.${user.id}` }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_stories" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_comment_likes" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_comment_pins" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_likes" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_reposts" }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "community_post_feedback", filter: `user_id=eq.${user.id}` }, scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "social_follows", filter: `follower_id=eq.${user.id}` }, scheduleRefresh).on("postgres_changes", {event:"UPDATE",schema:"public",table:"profiles"},scheduleRefresh).on("postgres_changes", { event: "*", schema: "public", table: "messages" }, scheduleRefresh).subscribe();
    return () => { active=false;if (refreshTimer.current) clearTimeout(refreshTimer.current); void client.removeChannel(channel); };
  }, [refresh, user]);
  useEffect(()=>{const owner=user?.id;if(!owner)return;return subscribeChannelInbox(owner,()=>{void loadChannelUnreadTotal(owner).then(count=>{if(account.current===owner)setUnreadChannels(count);}).catch(()=>undefined);});},[user?.id]);
  useEffect(() => subscribePostLikes(owner => { if (account.current === owner) setPosts(current => current); }), [setPosts]);
  useEffect(() => subscribeFollows(owner => { if (account.current === owner) setPosts(current => current); }), [setPosts]);
  const likePost = useCallback(async (id: string) => {
    const owner = user?.id, post = postsRef.current.find(item => item.id === id);
    if (!owner || !post) return;
    const current = mergePostLikes(owner, [post])[0];
    requestPostLike(owner, current, !current.liked, () => { if (account.current === owner) Alert.alert(i18n.t("common.error")); });
  }, [user?.id]);
  useEffect(() => subscribeSavedPosts((owner, id, saved, kind) => { if (kind && kind !== "post") return; if (account.current === owner) { saveRevision.current++; setPosts(current => current.map(post => post.id === id ? { ...post, saved } : post)); } }), [setPosts]);
  const savePost = useCallback(async (id: string) => {
    const owner = user?.id;
    if (!owner) return;
    const previous = savedPostState(owner, id, Boolean(postsRef.current.find(post => post.id === id)?.saved));
    try { await setSavedPost(owner, id, !previous, previous); }
    catch { if (account.current === owner) Alert.alert(i18n.t("savedPosts.title"), i18n.t("savedPosts.failed")); }
  }, [user?.id]);
  const deletePost = useCallback(async (id: string) => {
    if (pendingDeletes.current.has(id)) return;
    pendingDeletes.current.add(id);
    setPosts((current) => current.filter((post) => post.id !== id));
    try { setPosts((await deleteCommunityPost(id)).map(mapPost)); }
    catch (error) { void refresh(); throw error; }
    finally { pendingDeletes.current.delete(id); }
  }, [refresh]);
  const repostPost = useCallback(async (id: string, authorName: string) => {
    if (pendingReposts.current.has(id)) return;
    pendingReposts.current.add(id);
    let previous = false;
    setPosts((current) => {
      previous = Boolean(current.find((post) => post.id === id)?.reposted);
      return current.map((post) => post.id === id ? { ...post, reposted: !previous } : post);
    });
    try {
      const updated = (await repostCommunityPost(id, authorName)).map(mapPost);
      const ownRepost = !previous ? updated.find(post => post.id === id && post.repostedById === user?.id) : undefined;
      setPosts(ownRepost ? [ownRepost, ...updated.filter(post => post.feedKey !== ownRepost.feedKey)] : updated);
    }
    catch (error) { setPosts((current) => current.map((post) => post.id === id ? { ...post, reposted: previous } : post)); throw error; }
    finally { pendingReposts.current.delete(id); }
  }, [user?.id]);
  const addComment = useCallback(async (id: string, text: string, authorName: string, parentCommentId?: string) => { const result = await addCommunityComment(id, authorName, text, parentCommentId); setPosts(result.posts.map(mapPost)); return result.comment ? { ...result.comment, likes: result.comment.likes ?? 0, liked: Boolean(result.comment.liked) } satisfies HubComment : undefined; }, []);
  const likeComment = useCallback(async (commentId: string, liked: boolean) => {
    const comment = postsRef.current.flatMap(post => post.commentItems ?? []).find(item => item.id === commentId);
    if (!comment || !user?.id) throw new Error("Comment is unavailable");
    const owner = user.id, intents = commentLikes.current!;
    intents.request(comment, liked, async (id, desired) => {
      if (account.current !== owner || commentLikes.current !== intents) throw new Error("Comment like session changed");
      commentRevision.current++;
      try { await setCommunityCommentLike(id, desired, owner); }
      finally { commentRevision.current++; }
    });
  }, [user?.id]);
  const editComment = useCallback(async (commentId: string, text: string) => { setPosts((await editCommunityComment(commentId, text)).map(mapPost)); }, []);
  const removeComment = useCallback((commentId: string, postId: string):Promise<void> => {
    const owner=user?.id;if(!owner)return Promise.reject(new Error("Sign in required"));
    const key=owner+":"+postId+":"+commentId,existing=commentDeletes.current.get(key);if(existing)return existing;
    const ids=commentDeletionIds(postsRef.current.filter(post=>post.id===postId).flatMap(post=>post.commentItems??[]),commentId);
    const operation=(async()=>{
      commentRevision.current++;
      try{
        await deleteCommunityComment(commentId,postId,owner);
        if(account.current!==owner)return;
        for(const id of ids){deletedComments.current.add(id);commentLikes.current!.forget(id);}
        setPosts(current=>current.map(post=>{if(post.id!==postId)return post;const items=(post.commentItems??[]).filter(item=>!ids.has(item.id));return{...post,commentItems:items,comments:items.length};}));
      }finally{commentRevision.current++;commentDeletes.current.delete(key);}
    })();commentDeletes.current.set(key,operation);return operation;
  }, [setPosts,user?.id]);
  const pinComment = useCallback(async (commentId: string, postId: string, pinned: boolean) => { setPosts((await setCommunityCommentPinned(commentId, postId, pinned)).map(mapPost)); }, []);
  const createPost = useCallback(async (input: { body: string; audience: AudienceSelection; authorName: string; isPremium?: boolean; onPublishing?:()=>void;onPreparationProgress?:(progress:number)=>void; preparationSignal?:AbortSignal; onMediaProgress?: (completed: number, total: number) => void; mediaUris?: string[]; mediaTypes?: Array<"image" | "video">; mediaType?: "image" | "video" }) => {
    const body = input.body.trim();
    commentRevision.current++;
    const published = await createCommunityPost({
      authorName: input.authorName, body, category: inferCategory(body), imageUris: input.mediaUris,
      onPublishing:input.onPublishing,onPreparationProgress:input.onPreparationProgress,preparationSignal:input.preparationSignal,onMediaProgress: input.onMediaProgress, mediaTypes: input.mediaTypes, mediaType: input.mediaType,
      audience: input.audience, isPremium: input.isPremium
    });
    commentRevision.current++;
    setPosts(current => {
      const returned = published.map(mapPost);
      const ids = new Set(returned.map(post => post.id));
      return published.some(post => post.publicationRefreshPending)
        ? [...returned, ...current.filter(post => !ids.has(post.id))] : returned;
    });
  }, []);
  const createStory = useCallback(async (input: Parameters<typeof createCommunityStory>[0]) => { const result = await createCommunityStory(input); if (result) { const viewed = new Set(await getViewedCommunityStoryIds(user?.id).catch(() => [])); setStories(result.map((story) => mapStory(story, viewed))); } }, [user?.id]);
  const markStoryViewed = useCallback((storyId: string) => { setStories((current) => current.map((story) => story.id === storyId ? { ...story, viewed: true } : story)); void markCommunityStoryViewed(storyId, user?.id); }, [user?.id]);
  const pruneStories = useCallback(() => setStories((current) => activeStories(current)), []);
  const followAuthor = useCallback(async (authorId: string) => {
    const owner = user?.id;
    if (!owner || owner === authorId) return;
    const previous = Boolean(postsRef.current.find(post => post.authorId === authorId)?.followingAuthor);
    const state = mergeFollow(owner, authorId, previous);
    requestFollow(owner, authorId, previous, !state.following, () => { if (account.current === owner) Alert.alert(i18n.t("common.error"), i18n.t("socialActions.failed")); });
  }, [user?.id]);
  const applyPostFeedback = useCallback(async (postId: string, signal: PostFeedbackSignal) => {
    if (!user?.id || pendingFeedback.current.has(postId)) return;
    pendingFeedback.current.add(postId);
    const snapshot = posts;
    setPosts((current) => signal === "not_interested" ? current.filter((post) => post.id !== postId) : current.map((post) => post.id === postId ? { ...post, feedback: signal } : post));
    try { await setPostFeedback(user.id, postId, signal); await refresh(); }
    catch (error) { setPosts(snapshot); throw error; }
    finally { pendingFeedback.current.delete(postId); }
  }, [posts, refresh, user?.id]);
  const undoPostFeedback = useCallback(async (postId: string) => { if (!user?.id) return; await clearPostFeedback(user.id, postId); await refresh(); }, [refresh, user?.id]);
  const reportPost = useCallback(async (postId: string, reason: PostReportReason) => {
    if (!user?.id || pendingFeedback.current.has(postId)) return;
    pendingFeedback.current.add(postId);
    const snapshot = posts;
    setPosts((current) => current.filter((post) => post.id !== postId));
    try { await reportCommunityPost(user.id, postId, reason); }
    catch (error) { setPosts(snapshot); throw error; }
    finally { pendingFeedback.current.delete(postId); }
  }, [posts, user?.id]);
  return { posts, setPosts, stories, addStory: createStory, createPost, createStory, likePost, savePost, deletePost, addComment, likeComment, editComment, removeComment, pinComment, repostPost, followAuthor, applyPostFeedback, undoPostFeedback, reportPost, markStoryViewed, pruneStories, threads, creators, refreshing, refresh, error, unreadChats: threads.reduce((total, thread) => total + thread.unread, 0), unreadChannels };
}

async function loadHubThreads(userId?: string): Promise<HubThread[]> {
  if (!userId) return [];
  try {
    return (await loadDirectThreads(userId)).map((thread) => ({ id: thread.id, name: thread.title || (thread.threadType === "group" ? "Peefit group" : "Peefit member"), role: thread.threadType === "group" ? "Group chat" : thread.handle || "Member", message: thread.lastMessage || "No messages yet", unread: thread.unread, group: thread.threadType === "group", avatar: thread.avatarUrl, otherUserId: thread.otherUserId || undefined }));
  } catch { return []; }
}

async function loadHubCreators(): Promise<HubCreator[]> {
  if (!hubRelease.creators) return [];
  if (!supabase) return [];
  const { data, error } = await supabase.from("profiles").select("id,full_name,avatar_url,is_verified,creator_category").eq("is_creator", true).limit(12);
  if (error || !data) return [];
  return data.map((profile) => ({ id: String(profile.id), name: String(profile.full_name ?? "Peefit creator"), category: String(profile.creator_category ?? "Fitness creator"), avatar: profile.avatar_url ? String(profile.avatar_url) : undefined, verified: Boolean(profile.is_verified) }));
}
