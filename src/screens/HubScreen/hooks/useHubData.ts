import { useCallback, useState } from "react";

export type HubPost = { id: string; author: string; time: string; category: string; title: string; body: string; likes: number; comments: number; liked?: boolean; saved?: boolean; media?: { type: "image" | "video"; uri: string } };
export type HubThread = { id: string; name: string; role: string; message: string; unread: number; group?: boolean };

const initialPosts: HubPost[] = [
  { id: "1", author: "Amaka Okafor", time: "18 min ago", category: "Recipes", title: "My 15-minute protein bowl", body: "Greek yoghurt, berries, oats and a spoon of peanut butter. Simple, filling and ready before my morning walk.", likes: 48, comments: 12, media: { type: "image", uri: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=80" } },
  { id: "2", author: "Daniel Mensah", time: "1 hr ago", category: "Workouts", title: "Small win, big energy", body: "Finished the beginner strength plan today. Showing up consistently is starting to feel easier.", likes: 76, comments: 18, media: { type: "video", uri: "workout-preview" } },
  { id: "3", author: "Sarah Miller", time: "Yesterday", category: "Motivation", title: "Progress is not always loud", body: "A gentle reminder for the community: one healthy choice is still progress worth celebrating.", likes: 113, comments: 27 }
];

const threads: HubThread[] = [
  { id: "sarah-fit", name: "Sarah Miller", role: "Creator · HIIT Coach", message: "Your lower-impact option is ready for you.", unread: 2 },
  { id: "fitai-general", name: "FitAI Daily Crew", role: "Group · 127 online", message: "Sunday workout check-ins are open.", unread: 8, group: true },
  { id: "noah-steps", name: "Noah James", role: "Member · Step streak", message: "Join the 7pm walk challenge?", unread: 1 }
];

export function useHubData() {
  const [posts, setPosts] = useState(initialPosts);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    const freshPost: HubPost = { id: `fresh-${Date.now()}`, author: "FitAI community", time: "Just now", category: "Motivation", title: "A fresh check-in from the community", body: "Every small action counts today. What healthy win are you celebrating?", likes: 0, comments: 0 };
    setPosts((current) => [freshPost, ...current.filter((post) => !post.id.startsWith("fresh-") )].slice(0, 6));
    setRefreshing(false);
  }, []);
  return { posts, setPosts, threads, refreshing, refresh, members: "12.4k", active: "1.8k", postsToday: "246" };
}
