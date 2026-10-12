import { readPostLikes } from "../services/PostLikeService";
import { resolvePostMedia, type PostMediaItem } from "../utils/communityPostMedia";
import { supabase } from "../lib/supabase";
import { getCommunityMediaSignedUrl } from "./community";

const allowDevelopmentSocialSeeds = __DEV__ && process.env.EXPO_PUBLIC_ENABLE_SOCIAL_SEED_DATA === "true";

export type CommunityProfilePost = {
  id: string;
  title: string;
  body: string;
  category: string;
  createdAt: string;
  likes: number;
  liked?: boolean;
  mediaItems?: PostMediaItem[];
  comments: number;
  imageUrl?: string;
  mediaType?: "image" | "video";
  locked?: boolean;
  originalPostId?: string;
  reposted?: boolean;
  repostedAt?: string;
  originalAuthorName?: string;
  originalAuthorHandle?: string;
};

export type CommunityProfile = {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  coverImage?: string;
  bio: string;
  isCreator: boolean;
  isVerified: boolean;
  creatorCategory?: string;
  stats: {
    followers: string;
    following: string;
    posts: string;
    followerCount?: number;
    followingCount?: number;
    postCount?: number;
  };
  creatorStats?: {
    members: string;
    premium: string;
    vip: string;
    sold: string;
  };
  posts: CommunityProfilePost[];
  nextPosts?: ProfilePostCursor;
}

const defaultCover = "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=85";
const defaultAvatar = "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=420&q=85";

const localProfiles: Record<string, CommunityProfile> = {
  "sarah-fit": {
    id: "sarah-fit",
    name: "Sarah Miller",
    handle: "@sarah_fit",
    avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=360&q=85",
    coverImage: defaultCover,
    bio: "Certified Personal Trainer & Nutrition Coach. Helping 10k+ people transform their lives with smart strength, simple meals, and sustainable habits.",
    isCreator: true,
    isVerified: true,
    creatorCategory: "HIIT & strength",
    stats: { followers: "12.4k", following: "312", posts: "86" },
    creatorStats: { members: "12k", premium: "847", vip: "142", sold: "3.2k" },
    posts: [
      { id: "sarah-mobility", title: "Quick 10-min morning mobility flow", body: "Perfect before steps, coffee, or your first lift of the day.", category: "Free", createdAt: "2h ago", likes: 1200, comments: 48, imageUrl: "https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?auto=format&fit=crop&w=900&q=85" },
      { id: "sarah-vip", title: "VIP lower-body progression", body: "Glutes, hamstrings, tempo work, and a recovery finisher.", category: "VIP", createdAt: "5h ago", likes: 500, comments: 20, locked: true, imageUrl: "https://images.unsplash.com/photo-1517963628607-235ccdd5476c?auto=format&fit=crop&w=900&q=85" },
      { id: "sarah-live", title: "Live core clinic replay", body: "Anti-rotation strength, breathing, and safer planks.", category: "Live", createdAt: "2d ago", likes: 2100, comments: 184, mediaType: "video", imageUrl: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=900&q=85" }
    ]
  },
  "amaka-okafor": {
    id: "amaka-okafor", name: "Amaka Okafor", handle: "@amaka_okafor", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=320&q=85", coverImage: defaultCover, bio: "Sharing practical meals, small wins, and routines that fit real life.", isCreator: false, isVerified: false, stats: { followers: "1.2k", following: "312", posts: "24" }, posts: [{ id: "amaka-bowl", title: "My 15-minute protein bowl", body: "Greek yoghurt, berries, oats and a spoon of peanut butter. Simple, filling and ready before my morning walk.", category: "Recipes", createdAt: "18 min ago", likes: 48, comments: 12, imageUrl: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=80" }]
  },
  "daniel-mensah": {
    id: "daniel-mensah", name: "Daniel Mensah", handle: "@daniel_moves", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=320&q=85", coverImage: defaultCover, bio: "Beginner strength, steady habits, and showing up one session at a time.", isCreator: false, isVerified: false, stats: { followers: "847", following: "126", posts: "18" }, posts: [{ id: "daniel-strength", title: "Small win, big energy", body: "Finished the beginner strength plan today. Showing up consistently is starting to feel easier.", category: "Workouts", createdAt: "1 hr ago", likes: 76, comments: 18, mediaType: "video" }]
  },
  "elena-rodriguez": {
    id: "elena-rodriguez", name: "Elena Rodriguez", handle: "@elena_flow", avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=85", coverImage: defaultCover, bio: "Mobility, recovery, and balanced routines for busy days.", isCreator: false, isVerified: false, stats: { followers: "2.1k", following: "188", posts: "31" }, posts: [{ id: "elena-lunch", title: "My colourful lunch prep", body: "A little planning made this balanced bowl easy to enjoy between meetings.", category: "Nutrition", createdAt: "Just now", likes: 21, comments: 4, imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80" }]
  },
  "marcus-vane": {
    id: "marcus-vane", name: "Marcus Vane", handle: "@marcus_runs", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=85", coverImage: defaultCover, bio: "Running, mobility, and simple movement resets.", isCreator: false, isVerified: false, stats: { followers: "1.8k", following: "204", posts: "42" }, posts: [{ id: "marcus-reset", title: "Move for ten minutes", body: "Sharing a quick mobility flow for anyone who needs a reset today.", category: "Workouts", createdAt: "4 min ago", likes: 34, comments: 7, mediaType: "video" }]
  },
  "noah-steps": {
    id: "noah-steps", name: "Noah James", handle: "@noah_steps", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=85", coverImage: defaultCover, bio: "Making daily steps feel achievable and fun.", isCreator: false, isVerified: false, stats: { followers: "692", following: "98", posts: "15" }, posts: []
  }
};

const galleryImages = [
  "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1543353071-873f17a7a088?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?auto=format&fit=crop&w=600&q=80"
];

Object.values(localProfiles).forEach((profile) => {
  const target = Number.parseInt(profile.stats.posts, 10);
  if (!profile.posts.length || !Number.isFinite(target) || profile.posts.length >= target) return;
  const seeds = profile.posts;
  profile.posts = Array.from({ length: target }, (_, index) => {
    const seed = seeds[index % seeds.length];
    return {
      ...seed,
      id: `${profile.id}-post-${index + 1}`,
      imageUrl: seed.mediaType === "video" && index % 3 === 1 ? undefined : galleryImages[index % galleryImages.length],
      title: index < seeds.length ? seed.title : `${seed.title} · ${index + 1}`,
      createdAt: index < seeds.length ? seed.createdAt : `${index + 1}d ago`
    };
  });
});

export function getLocalCommunityProfile(id: string, fallbackName?: string) {
  if (!allowDevelopmentSocialSeeds) return null;
  const existing = localProfiles[id];
  if (existing) return existing;
  const name = fallbackName?.trim() || "Peefit Member";
  return {
    id,
    name,
    handle: `@${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "peefit_member"}`,
    avatar: defaultAvatar,
    coverImage: defaultCover,
    bio: "Sharing workouts, food wins, and progress inside the Peefit community.",
    isCreator: false,
    isVerified: false,
    stats: { followers: "0", following: "0", posts: "0" },
    posts: []
  } satisfies CommunityProfile;
}

export async function loadCommunityProfile(id: string, fallbackName?: string) {
  if (!supabase || !isUuid(id)) return allowDevelopmentSocialSeeds ? localProfiles[id] ?? null : null;

  try {
    const { data, error } = await supabase.rpc("get_linked_profile", { p_profile_id: id });
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row || row.access_status !== "available" || !row.id) return null;
    const name = String(row.full_name ?? fallbackName ?? "Peefit Member");
    const handle = row.handle ? String(row.handle) : name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "peefit_member";
    const page = await loadProfilePostPage(id);
    const posts = page.posts;
    return {
      id,
      name,
      handle: handle.startsWith("@") ? handle : `@${handle}`,
      avatar: row.avatar_url ? String(row.avatar_url) : undefined,
      coverImage: row.cover_url ? String(row.cover_url) : undefined,
      bio: row.bio ? String(row.bio) : "Peefit member",
      isCreator: Boolean(row.is_creator),
      isVerified: Boolean(row.is_verified),
      creatorCategory: row.creator_category ? String(row.creator_category) : undefined,
      stats: {
        followers: formatCount(row.follower_count),
        following: formatCount(row.following_count),
        posts: formatCount(page.total),
        followerCount: Number(row.follower_count ?? 0),
        followingCount: Number(row.following_count ?? 0),
        postCount: page.total
      },
      creatorStats: undefined,
      posts,
      nextPosts: page.next
    } satisfies CommunityProfile;
  } catch {
    throw new Error("Profile could not be loaded.");
  }
}

export type ProfilePostCursor = { time: string; key: string };
export async function loadProfilePostPage(profileId: string, cursor?: ProfilePostCursor) {
  if (!supabase) throw new Error("Account unavailable");
  const client = supabase;
  const { data: auth } = await client.auth.getUser();
  const owner = auth.user?.id;
  if (!owner) throw new Error("Account unavailable");
  const { data, error } = await client.rpc("get_profile_post_page", { target_profile: profileId, before_time: cursor?.time ?? null, before_key: cursor?.key ?? null, page_size: 20 });
  if (error) throw error;
  const all = (data?.items ?? []) as Array<Record<string, any>>;
  const rows = all.slice(0, 20);
  const ids = [...new Set(rows.map(row => String(row.id)))];
  const likes = await readPostLikes(owner, ids);
  const identities = new Map<string, any>();
  await Promise.all([...new Set(rows.map(row => String(row.user_id)))].map(async id => {
    const result = await client.rpc("get_public_profile", { profile_id: id });
    if (result.error) throw result.error;
    identities.set(id, Array.isArray(result.data) ? result.data[0] : result.data);
  }));
  const repostResult = ids.length ? await client.from("community_reposts").select("post_id").eq("user_id", owner).in("post_id", ids) : { data: [], error: null };
  if (repostResult.error) throw repostResult.error;
  const repostIds = new Set((repostResult.data ?? []).map(row => String(row.post_id)));
  const posts = await Promise.all(rows.map(async row => {
    const references = Array.isArray(row.media_urls) ? row.media_urls.filter((value: unknown): value is string => typeof value === "string") : [];
    const mediaItems = await resolvePostMedia(references, async reference => ({ imageUrl: reference.startsWith("storage://community-media/") ? await getCommunityMediaSignedUrl(reference.slice("storage://community-media/".length)) : reference }));
    const identity = identities.get(String(row.user_id));
    return { id: row.is_repost ? String(row.entry_key) : String(row.id), originalPostId: row.is_repost ? String(row.id) : undefined, repostedAt: row.is_repost ? String(row.event_at) : undefined, originalAuthorName: row.is_repost ? identity?.full_name : undefined, originalAuthorHandle: row.is_repost ? identity?.handle : undefined, ...parsePostContent(String(row.content ?? "")), category: String(row.category ?? "General"), createdAt: String(row.created_at), ...likes.get(String(row.id)), likes: likes.get(String(row.id))?.likes ?? 0, comments: Number(row.comments_count ?? 0), locked: Boolean(row.is_premium), imageUrl: mediaItems[0]?.uri, mediaType: mediaItems[0]?.type, mediaItems, reposted: repostIds.has(String(row.id)) } satisfies CommunityProfilePost;
  }));
  if ((await client.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
  const last = rows[rows.length - 1];
  return { posts, total: Number(data?.total ?? posts.length), next: all.length > 20 && last ? { time: String(last.event_at), key: String(last.entry_key) } : undefined };
}



export function getProfilePosts(profile: CommunityProfile) {
  return profile.posts;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function parsePostContent(value: string) {
  const normalized = value.trim();
  if (normalized.startsWith("__peefit_body_v2__\n")) return { title: "", body: normalized.slice("__peefit_body_v2__\n".length).trim() };
  const [title, ...body] = normalized.split(/\n\n+/);
  return body.length ? { title, body: body.join("\n\n") } : { title: "", body: title };
}

function getFirstMediaReference(value: unknown) {
  if (Array.isArray(value)) return value.find((item): item is string => typeof item === "string" && Boolean(item.trim()));
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed.find((item): item is string => typeof item === "string" && Boolean(item.trim())) : value; } catch { return value; }
  }
  return undefined;
}

function detectMediaType(reference: string): "image" | "video" {
  return /\.(mp4|mov|m4v|webm)(?:$|[?#])/i.test(reference) ? "video" : "image";
}

function formatCount(value: unknown) {
  const count = Number(value ?? 0);
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1)}m`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1)}k`;
  return String(count);
}
