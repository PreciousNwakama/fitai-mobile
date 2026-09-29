import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../data/auth";
import { loadChannels, type Channel } from "../../../data/channels";
import { addCommunityComment, createCommunityPost, createCommunityStory, getViewedCommunityStoryIds, loadCommunityPosts, loadCommunityStories, markCommunityStoryViewed, repostCommunityPost, toggleCommunityLike, toggleCommunitySave, type CommunityPost, type CommunityStory } from "../../../data/community";
import type { AudienceSelection } from "../../../data/privacy";
import { supabase } from "../../../lib/supabase";
import type { SharedLocation } from "../../../services/LocationSharingService";

export type HubComment = { id: string; authorName: string; text: string; createdAt: string };
export type HubPost = { id: string; author: string; authorId?: string; authorHandle?: string; time: string; category: string; title: string; body: string; likes: number; comments: number; liked?: boolean; saved?: boolean; avatar?: string; media?: { type: "image" | "video"; uri: string }; audience?: AudienceSelection; commentItems?: HubComment[]; isPremium?: boolean; location?: SharedLocation };
export type HubThread = { id: string; name: string; role: string; message: string; unread: number; group?: boolean };
export type HubStory = { id: string; userId: string; userName: string; avatar?: string; createdAt: number; mediaType: "image" | "video"; uri: string; mediaStoragePath?: string; caption?: string; viewed?: boolean; audience?: AudienceSelection };
export type HubCreator = { id: string; name: string; category: string; avatar?: string; verified: boolean };

const day = 24 * 60 * 60 * 1000;
function activeStories(stories: HubStory[]) { return stories.filter((story) => Date.now() - story.createdAt < day); }
function formatTime(value: string) { const minutes = Math.max(1, Math.round((Date.now() - Date.parse(value)) / 60000)); return minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : `${Math.round(minutes / 1440)}d ago`; }
function mapPost(post: CommunityPost): HubPost { const authorId = post.userId; return { id: post.id, author: post.authorName, authorId, authorHandle: post.authorHandle ? (post.authorHandle.startsWith("@") ? post.authorHandle : `@${post.authorHandle}`) : undefined, time: formatTime(post.createdAt), category: post.category, title: post.title, body: post.body, likes: post.likes, comments: post.comments.length, liked: post.liked, saved: post.saved, avatar: post.avatarUrl, media: post.imageUrl ? { type: "image", uri: post.imageUrl } : undefined, audience: post.audience, commentItems: post.comments, isPremium: post.isPremium, location: post.location }; }
function mapStory(story: CommunityStory, viewedIds: Set<string>): HubStory { return { id: story.id, userId: story.userId, userName: story.userName, avatar: story.avatarUrl, createdAt: Date.parse(story.createdAt), mediaType: story.mediaType, uri: story.mediaUrl, mediaStoragePath: story.mediaStoragePath, caption: story.caption, viewed: viewedIds.has(story.id), audience: story.audience }; }

export function useHubData() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<HubPost[]>([]);
  const [stories, setStories] = useState<HubStory[]>([]);
  const [threads, setThreads] = useState<HubThread[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [creators, setCreators] = useState<HubCreator[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [communityPosts, remoteStories, viewed, realThreads, realChannels, realCreators] = await Promise.all([loadCommunityPosts(), loadCommunityStories(), getViewedCommunityStoryIds(user?.id), loadHubThreads(user?.id), loadChannels(user?.id), loadHubCreators()]);
      setPosts(communityPosts.map(mapPost));
      setStories((remoteStories ?? []).map((story) => mapStory(story, new Set(viewed))));
      setThreads(realThreads);
      setChannels(realChannels);
      setCreators(realCreators);
      setError(null);
    } catch { setError("Community content could not be loaded. Pull to retry."); }
    finally { setRefreshing(false); }
  }, [user?.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!supabase || !user) return;
    const client = supabase;
    const channel = client.channel(`hub-community:${user.id}`).on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "community_stories" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "community_likes" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => { void refresh(); }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [refresh, user]);
  const likePost = useCallback(async (id: string) => setPosts((await toggleCommunityLike(id)).map(mapPost)), []);
  const savePost = useCallback(async (id: string) => setPosts((await toggleCommunitySave(id)).map(mapPost)), []);
  const repostPost = useCallback(async (id: string, authorName: string) => setPosts((await repostCommunityPost(id, authorName)).map(mapPost)), []);
  const addComment = useCallback(async (id: string, text: string, authorName: string) => setPosts((await addCommunityComment(id, authorName, text)).map(mapPost)), []);
  const createPost = useCallback(async (input: { body: string; audience: AudienceSelection; authorName: string; isPremium?: boolean }) => { setPosts((await createCommunityPost({ authorName: input.authorName, body: input.body.trim(), category: "General", audience: input.audience, isPremium: input.isPremium })).map(mapPost)); }, []);
  const createStory = useCallback(async (input: { mediaType: "image" | "video"; uri: string; caption?: string; audience?: AudienceSelection; fileSize?: number; durationMs?: number; mimeType?: string; onProgress?: (progress: number) => void }) => { const result = await createCommunityStory(input); if (result) { const viewed = new Set(await getViewedCommunityStoryIds(user?.id)); setStories(result.map((story) => mapStory(story, viewed))); } }, [user?.id]);
  const markStoryViewed = useCallback((storyId: string) => { setStories((current) => current.map((story) => story.id === storyId ? { ...story, viewed: true } : story)); void markCommunityStoryViewed(storyId, user?.id); }, [user?.id]);
  const pruneStories = useCallback(() => setStories((current) => activeStories(current)), []);
  return { posts, setPosts, stories, addStory: createStory, createPost, createStory, likePost, savePost, addComment, repostPost, markStoryViewed, pruneStories, threads, channels, creators, refreshing, refresh, error, unreadChats: threads.reduce((total, thread) => total + thread.unread, 0), unreadChannels: 0 };
}

async function loadHubThreads(userId?: string): Promise<HubThread[]> {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase.from("messages").select("thread_id,sender_id,receiver_id,content,created_at,read_at").or(`sender_id.eq.${userId},receiver_id.eq.${userId}`).order("created_at", { ascending: false }).limit(100);
  if (error || !data) return [];
  const latest = new Map<string, typeof data[number]>();
  data.forEach((message) => { if (!latest.has(String(message.thread_id))) latest.set(String(message.thread_id), message); });
  const otherIds = Array.from(new Set(Array.from(latest.values()).map((message) => String(message.sender_id === userId ? message.receiver_id : message.sender_id)).filter(Boolean)));
  const { data: profiles } = otherIds.length ? await supabase.from("profiles").select("id,full_name,is_creator,creator_category").in("id", otherIds) : { data: [] };
  const profileMap = new Map((profiles ?? []).map((profile) => [String(profile.id), profile]));
  return Array.from(latest.entries()).map(([threadId, message]) => {
    const otherId = String(message.sender_id === userId ? message.receiver_id : message.sender_id);
    const profile = profileMap.get(otherId);
    return { id: threadId, name: String(profile?.full_name ?? "Peefit member"), role: profile?.is_creator ? String(profile.creator_category ?? "Creator") : "Member", message: String(message.content ?? "Shared an attachment"), unread: message.receiver_id === userId && !message.read_at ? 1 : 0 };
  });
}

async function loadHubCreators(): Promise<HubCreator[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("profiles").select("id,full_name,avatar_url,is_verified,creator_category").eq("is_creator", true).limit(12);
  if (error || !data) return [];
  return data.map((profile) => ({ id: String(profile.id), name: String(profile.full_name ?? "Peefit creator"), category: String(profile.creator_category ?? "Fitness creator"), avatar: profile.avatar_url ? String(profile.avatar_url) : undefined, verified: Boolean(profile.is_verified) }));
}
