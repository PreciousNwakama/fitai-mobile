import { useCallback, useEffect, useState } from "react";
import type { AudienceSelection } from "../../../data/privacy";
import { addCommunityComment, createCommunityPost, createCommunityStory, getViewedCommunityStoryIds, loadCommunityPosts, loadCommunityStories, markCommunityStoryViewed, repostCommunityPost, toggleCommunityLike, toggleCommunitySave, type CommunityPost, type CommunityStory } from "../../../data/community";
import { useAuth } from "../../../data/auth";
import { supabase } from "../../../lib/supabase";

export type HubComment = { id: string; authorName: string; text: string; createdAt: string };
export type HubPost = { id: string; author: string; authorId?: string; authorHandle?: string; time: string; category: string; title: string; body: string; likes: number; comments: number; liked?: boolean; saved?: boolean; avatar?: string; media?: { type: "image" | "video"; uri: string }; audience?: AudienceSelection; commentItems?: HubComment[]; isPremium?: boolean };
export type HubThread = { id: string; name: string; role: string; message: string; unread: number; group?: boolean };
export type HubStory = { id: string; userId: string; userName: string; avatar?: string; createdAt: number; mediaType: "image" | "video"; uri: string; caption?: string; viewed?: boolean; audience?: AudienceSelection };

const day = 24 * 60 * 60 * 1000;
const initialStories: HubStory[] = [
  { id: "story-sarah-1", userId: "sarah-fit", userName: "Sarah Miller", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 45 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=85", caption: "A little movement goes a long way 💪" },
  { id: "story-sarah-2", userId: "sarah-fit", userName: "Sarah Miller", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 38 * 60 * 1000, mediaType: "video", uri: "story-video-sarah", caption: "Join the community workout tonight" },
  { id: "story-noah-1", userId: "noah-steps", userName: "Noah James", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 3 * 60 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=900&q=85", caption: "Morning miles complete" },
  { id: "story-elena-1", userId: "elena-flow", userName: "Elena", avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 7 * 60 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=900&q=85", caption: "Reset and breathe ✨", viewed: true },
  { id: "story-fitai-1", userId: "fitai-community", userName: "Peefit Daily", avatar: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 10 * 60 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85", caption: "Share one healthy win today" }
];
const threads: HubThread[] = [
  { id: "sarah-fit", name: "Sarah Miller", role: "Creator · HIIT Coach", message: "Your lower-impact option is ready for you.", unread: 2 },
  { id: "fitai-general", name: "Peefit Daily Crew", role: "Group · 127 online", message: "Sunday workout check-ins are open.", unread: 8, group: true },
  { id: "noah-steps", name: "Noah James", role: "Member · Step streak", message: "Join the 7pm walk challenge?", unread: 1 }
];
function activeStories(stories: HubStory[]) { return stories.filter((story) => Date.now() - story.createdAt < day); }
function formatTime(value: string) { const minutes = Math.max(1, Math.round((Date.now() - Date.parse(value)) / 60000)); return minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : `${Math.round(minutes / 1440)}d ago`; }
function mapPost(post: CommunityPost): HubPost { const authorId = post.userId ?? `local-author-${post.authorName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`; return { id: post.id, author: post.authorName, authorId, authorHandle: `@${authorId.replace(/^local-author-/, "")}`, time: formatTime(post.createdAt), category: post.category, title: post.title, body: post.body, likes: post.likes, comments: post.comments.length, liked: post.liked, saved: post.saved, avatar: post.avatarUrl, media: post.imageUrl ? { type: "image", uri: post.imageUrl } : undefined, audience: post.audience, commentItems: post.comments, isPremium: post.isPremium }; }
function mapStory(story: CommunityStory, viewedIds: Set<string>): HubStory { return { id: story.id, userId: story.userId, userName: story.userName, avatar: story.avatarUrl, createdAt: Date.parse(story.createdAt), mediaType: story.mediaType, uri: story.mediaUrl, caption: story.caption, viewed: viewedIds.has(story.id), audience: story.audience }; }

export function useHubData() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<HubPost[]>([]);
  const [stories, setStories] = useState<HubStory[]>(activeStories(initialStories));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [communityPosts, remoteStories, viewed] = await Promise.all([loadCommunityPosts(), loadCommunityStories(), getViewedCommunityStoryIds(user?.id)]);
      setPosts(communityPosts.map(mapPost));
      if (remoteStories) setStories(remoteStories.map((story) => mapStory(story, new Set(viewed))));
      else setStories(activeStories(initialStories).map((story) => ({ ...story, viewed: viewed.includes(story.id) || story.viewed })));
      setError(null);
    } catch { setError("Community content could not be loaded. Pull to retry."); }
    finally { setRefreshing(false); }
  }, [user?.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!supabase || !user) return;
    const client = supabase;
    const channel = client.channel(`hub-community:${user.id}`).on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "community_stories" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, () => { void refresh(); }).on("postgres_changes", { event: "*", schema: "public", table: "community_likes" }, () => { void refresh(); }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [refresh, user]);
  const likePost = useCallback(async (id: string) => setPosts((await toggleCommunityLike(id)).map(mapPost)), []);
  const savePost = useCallback(async (id: string) => setPosts((await toggleCommunitySave(id)).map(mapPost)), []);
  const repostPost = useCallback(async (id: string, authorName: string) => setPosts((await repostCommunityPost(id, authorName)).map(mapPost)), []);
  const addComment = useCallback(async (id: string, text: string, authorName: string) => setPosts((await addCommunityComment(id, authorName, text)).map(mapPost)), []);
  const createPost = useCallback(async (input: { body: string; audience: AudienceSelection; authorName: string; isPremium?: boolean }) => { const [title, ...rest] = input.body.trim().split(/\n+/); setPosts((await createCommunityPost({ authorName: input.authorName, title: title || "Community update", body: rest.join("\n") || title || "", category: "General", audience: input.audience, isPremium: input.isPremium })).map(mapPost)); }, []);
  const createStory = useCallback(async (input: { mediaType: "image" | "video"; uri: string; caption?: string; audience?: AudienceSelection; fileSize?: number; durationMs?: number; mimeType?: string; onProgress?: (progress: number) => void }) => { const result = await createCommunityStory(input); if (result) { const viewed = new Set(await getViewedCommunityStoryIds(user?.id)); setStories(result.map((story) => mapStory(story, viewed))); } }, [user?.id]);
  const markStoryViewed = useCallback((storyId: string) => { setStories((current) => current.map((story) => story.id === storyId ? { ...story, viewed: true } : story)); void markCommunityStoryViewed(storyId, user?.id); }, [user?.id]);
  const pruneStories = useCallback(() => setStories((current) => activeStories(current)), []);
  return { posts, setPosts, stories, addStory: createStory, createPost, createStory, likePost, savePost, addComment, repostPost, markStoryViewed, pruneStories, threads, refreshing, refresh, error, unreadChats: threads.reduce((total, thread) => total + thread.unread, 0), unreadChannels: 4, liveNow: true, members: "12.4k", active: "1.8k", postsToday: "246" };
}
