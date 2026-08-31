import { useCallback, useState } from "react";

export type HubPost = { id: string; author: string; time: string; category: string; title: string; body: string; likes: number; comments: number; liked?: boolean; saved?: boolean; avatar?: string; media?: { type: "image" | "video"; uri: string } };
export type HubThread = { id: string; name: string; role: string; message: string; unread: number; group?: boolean };

const initialPosts: HubPost[] = [
  { id: "1", author: "Amaka Okafor", time: "18 min ago", category: "Recipes", title: "My 15-minute protein bowl", body: "Greek yoghurt, berries, oats and a spoon of peanut butter. Simple, filling and ready before my morning walk. I batch the ingredients on Sunday so weekday breakfasts stay easy, colourful, and satisfying.", likes: 48, comments: 12, media: { type: "image", uri: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=80" } },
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
    const stamp = Date.now();
    setPosts([
      { id: `refresh-${stamp}-1`, author: "Elena Rodriguez", time: "Just now", category: "Nutrition", title: "My colourful lunch prep", body: "A little planning made this balanced bowl easy to enjoy between meetings.", likes: 21, comments: 4, media: { type: "image", uri: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80" } },
      { id: `refresh-${stamp}-2`, author: "Marcus Vane", time: "4 min ago", category: "Workouts", title: "Move for ten minutes", body: "Sharing a quick mobility flow for anyone who needs a reset today.", likes: 34, comments: 7, media: { type: "video", uri: "workout-refresh" } },
      { id: `refresh-${stamp}-3`, author: "Amaka Okafor", time: "12 min ago", category: "Recipes", title: "Protein snacks that travel well", body: "Three simple options to keep your afternoon energy steady.", likes: 52, comments: 9 },
      { id: `refresh-${stamp}-4`, author: "Noah James", time: "26 min ago", category: "Motivation", title: "Today counts too", body: "You do not need a perfect week to make a meaningful choice today.", likes: 68, comments: 11 }
    ]);
    setRefreshing(false);
  }, []);
  return { posts, setPosts, threads, refreshing, refresh, unreadChats: threads.reduce((total, thread) => total + thread.unread, 0), unreadChannels: 4, liveNow: true, members: "12.4k", active: "1.8k", postsToday: "246" };
}
