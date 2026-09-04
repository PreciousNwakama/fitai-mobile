import { useCallback, useState } from "react";
import type { AudienceSelection } from "../../../data/privacy";

export type HubPost = { id: string; author: string; authorId?: string; authorHandle?: string; time: string; category: string; title: string; body: string; likes: number; comments: number; liked?: boolean; saved?: boolean; avatar?: string; media?: { type: "image" | "video"; uri: string }; audience?: AudienceSelection };
export type HubThread = { id: string; name: string; role: string; message: string; unread: number; group?: boolean };
export type HubStory = {
  id: string;
  userId: string;
  userName: string;
  avatar?: string;
  createdAt: number;
  mediaType: "image" | "video";
  uri: string;
  caption?: string;
  viewed?: boolean;
  audience?: AudienceSelection;
};

const initialPosts: HubPost[] = [
  { id: "1", authorId: "amaka-okafor", authorHandle: "@amaka_okafor", author: "Amaka Okafor", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=320&q=85", time: "18 min ago", category: "Recipes", title: "My 15-minute protein bowl", body: "Greek yoghurt, berries, oats and a spoon of peanut butter. Simple, filling and ready before my morning walk. I batch the ingredients on Sunday so weekday breakfasts stay easy, colourful, and satisfying.", likes: 48, comments: 12, media: { type: "image", uri: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=80" } },
  { id: "2", authorId: "daniel-mensah", authorHandle: "@daniel_moves", author: "Daniel Mensah", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=320&q=85", time: "1 hr ago", category: "Workouts", title: "Small win, big energy", body: "Finished the beginner strength plan today. Showing up consistently is starting to feel easier.", likes: 76, comments: 18, media: { type: "video", uri: "workout-preview" } },
  { id: "3", authorId: "sarah-fit", authorHandle: "@sarah_fit", author: "Sarah Miller", avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=360&q=85", time: "Yesterday", category: "Motivation", title: "Progress is not always loud", body: "A gentle reminder for the community: one healthy choice is still progress worth celebrating.", likes: 113, comments: 27 }
];

const threads: HubThread[] = [
  { id: "sarah-fit", name: "Sarah Miller", role: "Creator · HIIT Coach", message: "Your lower-impact option is ready for you.", unread: 2 },
  { id: "fitai-general", name: "FitAI Daily Crew", role: "Group · 127 online", message: "Sunday workout check-ins are open.", unread: 8, group: true },
  { id: "noah-steps", name: "Noah James", role: "Member · Step streak", message: "Join the 7pm walk challenge?", unread: 1 }
];

const day = 24 * 60 * 60 * 1000;
const initialStories: HubStory[] = [
  { id: "story-sarah-1", userId: "sarah-fit", userName: "Sarah Miller", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 45 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=85", caption: "A little movement goes a long way 💪" },
  { id: "story-sarah-2", userId: "sarah-fit", userName: "Sarah Miller", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 38 * 60 * 1000, mediaType: "video", uri: "story-video-sarah", caption: "Join the community workout tonight" },
  { id: "story-noah-1", userId: "noah-steps", userName: "Noah James", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 3 * 60 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=900&q=85", caption: "Morning miles complete" },
  { id: "story-elena-1", userId: "elena-flow", userName: "Elena", avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 7 * 60 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=900&q=85", caption: "Reset and breathe ✨", viewed: true },
  { id: "story-fitai-1", userId: "fitai-community", userName: "FitAI Daily", avatar: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=240&q=80", createdAt: Date.now() - 10 * 60 * 60 * 1000, mediaType: "image", uri: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85", caption: "Share one healthy win today" }
];

function activeStories(stories: HubStory[]) {
  const now = Date.now();
  return stories.filter((story) => now - story.createdAt < day);
}

export function useHubData() {
  const [posts, setPosts] = useState(initialPosts);
  const [stories, setStories] = useState(() => activeStories(initialStories));
  const [refreshing, setRefreshing] = useState(false);
  const addStory = useCallback((story: Omit<HubStory, "id" | "createdAt" | "viewed">) => {
    setStories((current) => [...activeStories(current), { ...story, id: `story-${Date.now()}`, createdAt: Date.now(), viewed: false }]);
  }, []);
  const markStoryViewed = useCallback((storyId: string) => {
    setStories((current) => current.map((story) => story.id === storyId ? { ...story, viewed: true } : story));
  }, []);
  const pruneStories = useCallback(() => {
    setStories((current) => activeStories(current));
  }, []);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    const stamp = Date.now();
    setPosts([
      { id: `refresh-${stamp}-1`, authorId: "elena-rodriguez", author: "Elena Rodriguez", avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=85", time: "Just now", category: "Nutrition", title: "My colourful lunch prep", body: "A little planning made this balanced bowl easy to enjoy between meetings.", likes: 21, comments: 4, media: { type: "image", uri: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80" } },
      { id: `refresh-${stamp}-2`, authorId: "marcus-vane", author: "Marcus Vane", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=85", time: "4 min ago", category: "Workouts", title: "Move for ten minutes", body: "Sharing a quick mobility flow for anyone who needs a reset today.", likes: 34, comments: 7, media: { type: "video", uri: "workout-refresh" } },
      { id: `refresh-${stamp}-3`, authorId: "amaka-okafor", author: "Amaka Okafor", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=320&q=85", time: "12 min ago", category: "Recipes", title: "Protein snacks that travel well", body: "Three simple options to keep your afternoon energy steady.", likes: 52, comments: 9 },
      { id: `refresh-${stamp}-4`, authorId: "noah-steps", author: "Noah James", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=85", time: "26 min ago", category: "Motivation", title: "Today counts too", body: "You do not need a perfect week to make a meaningful choice today.", likes: 68, comments: 11 }
    ]);
    setStories((current) => activeStories(current));
    setRefreshing(false);
  }, []);
  return { posts, setPosts, stories, addStory, markStoryViewed, pruneStories, threads, refreshing, refresh, unreadChats: threads.reduce((total, thread) => total + thread.unread, 0), unreadChannels: 4, liveNow: true, members: "12.4k", active: "1.8k", postsToday: "246" };
}
