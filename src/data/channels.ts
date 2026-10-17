import { resolveChannelPhoto, uploadChannelProfilePhoto, type ChannelPhotoSelection } from "../services/ChannelPhotoService";
import type { PostMediaItem } from "../utils/communityPostMedia";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "../lib/supabase";
import { requestErrorMessage } from "../utils/requestError";
import { uploadCommunityFile } from "../services/CommunityUploadService";

export type ChannelVisibility = "open" | "approval" | "private";
export type ChannelPostType = "text" | "image" | "video" | "poll" | "challenge" | "announcement";
export type ChannelMemberRole = "owner" | "moderator" | "member";
export type ChannelJoinStatus = "pending" | "approved" | "rejected";

export type Channel = {
  id: string;
  ownerId: string;
  title: string;
  handle: string;
  description: string;
  category: string;
  visibility: ChannelVisibility;
  requiresApproval: boolean;
  commentsEnabled: boolean;
  reactionsEnabled: boolean;
  coverImage: string;
  avatarImage: string;
  memberCount: number;
  postCount: number;
  engagementScore: number;
  isJoined: boolean;
  isOwner: boolean;
  isModerator?: boolean;
  isVerified: boolean;
  educatorEligible: boolean;
  createdAt: string;
};

export type ChannelPost = {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  type: ChannelPostType;
  content: string;
  mediaUrl?: string;
  mediaItems?: PostMediaItem[];
  mediaUrls?: string[];
  pollOptions?: string[];
  pinned: boolean;
  commentsEnabled: boolean;
  likes: number;
  comments: ChannelComment[];
  liked: boolean;
  saved: boolean;
  createdAt: string;
};

export type ChannelComment = {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
};

export type ChannelJoinRequest = {
  id: string;
  channelId: string;
  userId: string;
  userName: string;
  reason: string;
  status: ChannelJoinStatus;
  createdAt: string;
};

export type ChannelInput = {
  id?:string;photo?:ChannelPhotoSelection|null;
  ownerId: string;
  title: string;
  handle: string;
  description: string;
  category: string;
  visibility: ChannelVisibility;
  requiresApproval: boolean;
};

export type ChannelPostInput = {
  id?: string;
  channelId: string;
  authorId: string;
  authorName: string;
  type: ChannelPostType;
  content: string;
  mediaUrl?: string;
  mediaUrls?: string[];
  pinned?: boolean;
  commentsEnabled?: boolean;
  pollOptions?: string[];
};

const channelsKey = "fitai:channels:v1";
const channelPostsKey = "fitai:channel-posts:v1";
const channelRequestsKey = "fitai:channel-requests:v1";
const allowDevelopmentSocialSeeds = __DEV__ && process.env.EXPO_PUBLIC_ENABLE_SOCIAL_SEED_DATA === "true";

const now = () => new Date().toISOString();

const mockChannels: Channel[] = [
  {
    id: "fitai-morning-fuel",
    ownerId: "sarah-fit",
    title: "Morning Fuel Club",
    handle: "@morningfuel",
    description: "Simple breakfast wins, walking streaks, and gentle accountability before work.",
    category: "Nutrition",
    visibility: "open",
    requiresApproval: false,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=320&q=85",
    memberCount: 1284,
    postCount: 86,
    engagementScore: 92,
    isJoined: true,
    isOwner: false,
    isVerified: true,
    educatorEligible: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 72).toISOString()
  },
  {
    id: "strength-starters",
    ownerId: "local-user",
    title: "Strength Starters",
    handle: "@strengthstarters",
    description: "Beginner-friendly form notes, weekly challenges, and confidence in the gym.",
    category: "Workouts",
    visibility: "approval",
    requiresApproval: true,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?auto=format&fit=crop&w=320&q=85",
    memberCount: 742,
    postCount: 54,
    engagementScore: 78,
    isJoined: true,
    isOwner: true,
    isVerified: false,
    educatorEligible: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 42).toISOString()
  },
  {
    id: "mobility-reset",
    ownerId: "elena-flow",
    title: "Mobility Reset",
    handle: "@mobilityreset",
    description: "Five-minute mobility sessions and recovery education for busy people.",
    category: "Recovery",
    visibility: "open",
    requiresApproval: false,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=85",
    memberCount: 468,
    postCount: 33,
    engagementScore: 81,
    isJoined: false,
    isOwner: false,
    isVerified: true,
    educatorEligible: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 15).toISOString()
  },
  {
    id: "campus-cardio",
    ownerId: "coach-mike",
    title: "Campus Cardio",
    handle: "@campuscardio",
    description: "Outdoor runs, studio classes, and group energy for students and young professionals.",
    category: "Cardio",
    visibility: "approval",
    requiresApproval: true,
    commentsEnabled: false,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1517963628607-235ccdd5476c?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=85",
    memberCount: 236,
    postCount: 19,
    engagementScore: 64,
    isJoined: false,
    isOwner: false,
    isVerified: false,
    educatorEligible: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString()
  },
  {
    id: "global-meal-prep",
    ownerId: "priya-meals",
    title: "Global Meal Prep",
    handle: "@globalmealprep",
    description: "Practical protein meals from different kitchens around the world, with swaps for local ingredients.",
    category: "Nutrition",
    visibility: "open",
    requiresApproval: false,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1543352634-a1c51d9f1fa7?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=320&q=85",
    memberCount: 986,
    postCount: 71,
    engagementScore: 87,
    isJoined: false,
    isOwner: false,
    isVerified: true,
    educatorEligible: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6).toISOString()
  },
  {
    id: "desk-body-reset",
    ownerId: "mina-reset",
    title: "Desk Body Reset",
    handle: "@deskreset",
    description: "Short movement snacks for people who sit, study, commute, or work long hours.",
    category: "Mobility",
    visibility: "open",
    requiresApproval: false,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=320&q=85",
    memberCount: 351,
    postCount: 28,
    engagementScore: 73,
    isJoined: false,
    isOwner: false,
    isVerified: false,
    educatorEligible: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString()
  },
  {
    id: "women-lift-club",
    ownerId: "coach-ava",
    title: "Women Lift Club",
    handle: "@womenlift",
    description: "Strength training confidence, form education, and progressive overload without intimidation.",
    category: "Strength",
    visibility: "approval",
    requiresApproval: true,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=320&q=85",
    memberCount: 1216,
    postCount: 93,
    engagementScore: 94,
    isJoined: false,
    isOwner: false,
    isVerified: true,
    educatorEligible: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString()
  }
];

const mockPosts: ChannelPost[] = [
  {
    id: "fuel-pin",
    channelId: "fitai-morning-fuel",
    authorId: "sarah-fit",
    authorName: "Sarah Miller",
    type: "announcement",
    content: "Pinned: this week we are building a simple habit stack - water first, protein at breakfast, 10-minute walk.",
    pinned: true,
    commentsEnabled: true,
    likes: 426,
    comments: [
      { id: "c1", authorName: "Mia", text: "The walk reminder helped me today.", createdAt: new Date(Date.now() - 1000 * 60 * 34).toISOString() }
    ],
    liked: false,
    saved: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString()
  },
  {
    id: "fuel-challenge",
    channelId: "fitai-morning-fuel",
    authorId: "sarah-fit",
    authorName: "Sarah Miller",
    type: "challenge",
    content: "Challenge: log breakfast for three straight mornings. Keep it boring, repeatable, and easy to win.",
    mediaUrl: "https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=900&q=85",
    pinned: false,
    commentsEnabled: true,
    likes: 219,
    comments: [],
    liked: true,
    saved: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString()
  },
  {
    id: "strength-form",
    channelId: "strength-starters",
    authorId: "local-user",
    authorName: "You",
    type: "image",
    content: "Form note: keep the first two weeks light enough that every rep looks clean. Confidence comes from repeatable technique.",
    mediaUrl: "https://images.unsplash.com/photo-1576678927484-cc907957088c?auto=format&fit=crop&w=900&q=85",
    pinned: true,
    commentsEnabled: true,
    likes: 88,
    comments: [],
    liked: false,
    saved: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString()
  },
  {
    id: "global-swap",
    channelId: "global-meal-prep",
    authorId: "priya-meals",
    authorName: "Priya Nair",
    type: "image",
    content: "Ingredient swap: if quinoa is expensive where you live, try beans, lentils, rice, or yam with a lean protein. Peefit should adapt to your kitchen, not the other way around.",
    mediaUrl: "https://images.unsplash.com/photo-1543352634-a1c51d9f1fa7?auto=format&fit=crop&w=900&q=85",
    pinned: false,
    commentsEnabled: true,
    likes: 304,
    comments: [],
    liked: false,
    saved: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 54).toISOString()
  },
  {
    id: "lift-confidence",
    channelId: "women-lift-club",
    authorId: "coach-ava",
    authorName: "Coach Ava",
    type: "announcement",
    content: "Pinned: this channel approves members who want a respectful, beginner-safe strength space. Tell us your goal and current training level when you request to join.",
    pinned: true,
    commentsEnabled: true,
    likes: 590,
    comments: [],
    liked: false,
    saved: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 32).toISOString()
  }
];

const mockRequests: ChannelJoinRequest[] = [
  {
    id: "req-noah",
    channelId: "strength-starters",
    userId: "noah",
    userName: "Noah James",
    reason: "I am new to gym training and want a beginner-friendly space to learn form.",
    status: "pending",
    createdAt: new Date(Date.now() - 1000 * 60 * 47).toISOString()
  }
];

export async function loadChannels(currentUserId = "local-user") {
  const remote = await loadRemoteChannels(currentUserId);
  if (remote) {
    return remote;
  }

  if (!allowDevelopmentSocialSeeds) return [];
  const stored = await AsyncStorage.getItem(channelsKey);
  if (!stored) {
    await AsyncStorage.setItem(channelsKey, JSON.stringify(mockChannels));
    return withUserFlags(mockChannels, currentUserId);
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? withUserFlags(parsed as Channel[], currentUserId) : withUserFlags(mockChannels, currentUserId);
  } catch {
    return withUserFlags(mockChannels, currentUserId);
  }
}

export async function loadChannelDetail(channelId: string, currentUserId = "local-user") {
  const channels = await loadChannels(currentUserId);
  const channel = channels.find((item) => item.id === channelId);
  if (!channel) throw new Error("This channel is unavailable or you do not have access.");
  return channel;
}

export async function loadChannelPosts(channelId: string) {
  const remote = await loadRemoteChannelPosts(channelId);
  if (remote) {
    return remote;
  }

  if (!allowDevelopmentSocialSeeds) return [];
  const stored = await AsyncStorage.getItem(channelPostsKey);
  if (!stored) {
    await AsyncStorage.setItem(channelPostsKey, JSON.stringify(mockPosts));
    return mockPosts.filter((post) => post.channelId === channelId);
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? (parsed as ChannelPost[]).filter((post) => post.channelId === channelId) : mockPosts.filter((post) => post.channelId === channelId);
  } catch {
    return mockPosts.filter((post) => post.channelId === channelId);
  }
}

export async function loadChannelJoinRequests(channelId: string) {
  if (!allowDevelopmentSocialSeeds) return [];
  const stored = await AsyncStorage.getItem(channelRequestsKey);
  if (!stored) {
    await AsyncStorage.setItem(channelRequestsKey, JSON.stringify(mockRequests));
    return mockRequests.filter((request) => request.channelId === channelId && request.status === "pending");
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed)
      ? (parsed as ChannelJoinRequest[]).filter((request) => request.channelId === channelId && request.status === "pending")
      : mockRequests.filter((request) => request.channelId === channelId && request.status === "pending");
  } catch {
    return mockRequests.filter((request) => request.channelId === channelId && request.status === "pending");
  }
}

export async function createChannel(input: ChannelInput) {
  const channel: Channel = {
    id: input.id??`channel-${Date.now()}`,
    ownerId: input.ownerId,
    title: input.title.trim(),
    handle: normalizeHandle(input.handle || input.title),
    description: input.description.trim(),
    category: input.category,
    visibility: input.visibility,
    requiresApproval: input.requiresApproval,
    commentsEnabled: true,
    reactionsEnabled: true,
    coverImage: "https://images.unsplash.com/photo-1538805060514-97d9cc17730c?auto=format&fit=crop&w=1200&q=85",
    avatarImage: "",
    memberCount: 1,
    postCount: 0,
    engagementScore: 0,
    isJoined: true,
    isOwner: true,
    isVerified: false,
    educatorEligible: false,
    createdAt: now()
  };

  if (supabase) {
    const session=await supabase.auth.getUser();if(session.error||session.data.user?.id!==input.ownerId)throw Error("Account changed");
    const existing=await supabase.from("channels").select("id,owner_id").eq("id",channel.id).maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data){if(existing.data.owner_id!==input.ownerId)throw Error("Channel unavailable");const loaded=await loadChannels(input.ownerId);const saved=loaded.find(row=>row.id===channel.id);if(!saved)throw Error("Channel unavailable");return saved;}
    if(input.photo)channel.avatarImage=(await uploadChannelProfilePhoto(input.ownerId,channel.id,input.photo)).reference;
    const { error } = await supabase.from("channels").insert({
      id: channel.id,
      owner_id: channel.ownerId,
      title: channel.title,
      handle: channel.handle,
      description: channel.description,
      category: channel.category,
      visibility: channel.visibility,
      requires_approval: channel.requiresApproval,
      comments_enabled: channel.commentsEnabled,
      reactions_enabled: channel.reactionsEnabled,
      cover_image: channel.coverImage,
      avatar_image: channel.avatarImage,
      member_count: channel.memberCount,
      educator_status: "starter",
      created_at: channel.createdAt
    });

    if (!error) {
      if((await supabase.auth.getUser()).data.user?.id!==input.ownerId)throw Error("Account changed");
      channel.avatarImage=await resolveChannelPhoto(channel.avatarImage).catch(()=>"");
      return channel;
    }
    throw new Error(requestErrorMessage(error, "Channel could not be created. Please try again."));
  }

  if (!allowDevelopmentSocialSeeds) throw new Error("Channel creation requires an online Peefit account.");
  const current = await loadRawChannels();
  await AsyncStorage.setItem(channelsKey, JSON.stringify([channel, ...current]));
  return channel;
}

export async function joinOpenChannel(channelId: string, currentUserId = "local-user") {
  if (supabase) {
    const { error } = await supabase.from("channel_members").upsert({ channel_id: channelId, user_id: currentUserId }, { onConflict: "channel_id,user_id", ignoreDuplicates: true });
    if (error) throw new Error(requestErrorMessage(error, "Channel could not be joined."));
    return loadChannels(currentUserId);
  }
  const channels = await loadRawChannels();
  const next = channels.map((channel) => channel.id === channelId
    ? { ...channel, isJoined: true, memberCount: channel.isJoined ? channel.memberCount : channel.memberCount + 1 }
    : channel);

  await AsyncStorage.setItem(channelsKey, JSON.stringify(next));
  return withUserFlags(next, currentUserId);
}

export async function submitChannelJoinRequest(input: { channelId: string; userId: string; userName: string; reason: string }) {
  const request: ChannelJoinRequest = {
    id: `request-${Date.now()}`,
    channelId: input.channelId,
    userId: input.userId,
    userName: input.userName,
    reason: input.reason.trim(),
    status: "pending",
    createdAt: now()
  };

  if (supabase) {
    const { data, error } = await supabase.from("channel_join_requests").insert({
      channel_id: request.channelId,
      user_id: request.userId,
      reason: request.reason,
      status: request.status,
      created_at: request.createdAt
    }).select("id").single();

    if (!error) {
      return { ...request, id: String(data.id) };
    }
    throw new Error(requestErrorMessage(error, "Channel access could not be requested."));
  }

  const current = await loadRawRequests();
  await AsyncStorage.setItem(channelRequestsKey, JSON.stringify([request, ...current]));
  return request;
}

export async function resolveChannelJoinRequest(requestId: string, status: "approved" | "rejected") {
  const requests = await loadRawRequests();
  const request = requests.find((item) => item.id === requestId);
  const nextRequests = requests.map((item) => item.id === requestId ? { ...item, status } : item);
  await AsyncStorage.setItem(channelRequestsKey, JSON.stringify(nextRequests));

  if (status === "approved" && request) {
    const channels = await loadRawChannels();
    const nextChannels = channels.map((channel) => channel.id === request.channelId
      ? { ...channel, memberCount: channel.memberCount + 1 }
      : channel);
    await AsyncStorage.setItem(channelsKey, JSON.stringify(nextChannels));
  }
}

export async function createChannelPost(input: ChannelPostInput) {
  const post: ChannelPost = {
    id: input.id ?? `channel-post-${Date.now()}`,
    channelId: input.channelId,
    authorId: input.authorId,
    authorName: input.authorName,
    type: input.type,
    content: input.content.trim(),
    mediaUrl: input.mediaUrl,
    mediaUrls: input.mediaUrls,
    pollOptions: input.pollOptions,
    pinned: Boolean(input.pinned),
    commentsEnabled: input.commentsEnabled ?? true,
    likes: 0,
    comments: [],
    liked: false,
    saved: false,
    createdAt: now()
  };

  if (supabase) {
    const { error } = await supabase.from("channel_posts").insert({
      id: post.id,
      channel_id: post.channelId,
      author_id: post.authorId,
      content: post.content,
      media_urls: post.mediaUrls ?? (post.mediaUrl ? [post.mediaUrl] : null),
      post_type: post.type,
      pinned: post.pinned,
      comments_enabled: post.commentsEnabled,
      likes_count: 0,
      comments_count: 0,
      created_at: post.createdAt
    });

    if (!error) {
      return post;
    }
    throw new Error(requestErrorMessage(error, "Channel post could not be published."));
  }

  const posts = await loadRawPosts();
  await AsyncStorage.setItem(channelPostsKey, JSON.stringify([post, ...posts]));
  const channels = await loadRawChannels();
  await AsyncStorage.setItem(channelsKey, JSON.stringify(channels.map((channel) => channel.id === input.channelId ? { ...channel, postCount: channel.postCount + 1 } : channel)));
  return post;
}

export function getEducatorLevel(memberCount: number) {
  if (memberCount >= 1000) {
    return { name: "Peefit Educator", next: "Verified Educator", progress: 100, remaining: 0 };
  }

  if (memberCount >= 500) {
    return { name: "Trusted Voice", next: "Peefit Educator", progress: Math.round((memberCount / 1000) * 100), remaining: 1000 - memberCount };
  }

  if (memberCount >= 100) {
    return { name: "Community Builder", next: "Trusted Voice", progress: Math.round((memberCount / 500) * 100), remaining: 500 - memberCount };
  }

  return { name: "Starter", next: "Community Builder", progress: Math.round((memberCount / 100) * 100), remaining: 100 - memberCount };
}

export function formatChannelCount(value: number) {
  if (value >= 1000) {
    return `${Number.parseFloat((value / 1000).toFixed(1))}k`;
  }

  return `${value}`;
}

async function loadRawChannels() {
  if (!allowDevelopmentSocialSeeds) return [];
  const stored = await AsyncStorage.getItem(channelsKey);
  if (!stored) {
    await AsyncStorage.setItem(channelsKey, JSON.stringify(mockChannels));
    return mockChannels;
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as Channel[] : mockChannels;
  } catch {
    return mockChannels;
  }
}

async function loadRawPosts() {
  if (!allowDevelopmentSocialSeeds) return [];
  const stored = await AsyncStorage.getItem(channelPostsKey);
  if (!stored) {
    await AsyncStorage.setItem(channelPostsKey, JSON.stringify(mockPosts));
    return mockPosts;
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as ChannelPost[] : mockPosts;
  } catch {
    return mockPosts;
  }
}

async function loadRawRequests() {
  if (!allowDevelopmentSocialSeeds) return [];
  const stored = await AsyncStorage.getItem(channelRequestsKey);
  if (!stored) {
    await AsyncStorage.setItem(channelRequestsKey, JSON.stringify(mockRequests));
    return mockRequests;
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as ChannelJoinRequest[] : mockRequests;
  } catch {
    return mockRequests;
  }
}

function withUserFlags(channels: Channel[], currentUserId: string) {
  return channels.map((channel) => ({
    ...channel,
    isOwner: channel.ownerId === currentUserId || channel.isOwner,
    educatorEligible: channel.memberCount >= 1000
  }));
}

function normalizeHandle(value: string) {
  const handle = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 24);
  return `@${handle || "fitai"}`;
}

async function loadRemoteChannels(currentUserId: string) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("channels")
    .select("id,owner_id,title,handle,description,category,visibility,requires_approval,comments_enabled,reactions_enabled,cover_image,avatar_image,member_count,post_count,engagement_score,is_verified,created_at")
    .order("member_count", { ascending: false });

  if (error || !data) {
    if (error) throw new Error(requestErrorMessage(error, "Channels could not be loaded."));
    return null;
  }

  const { data: memberships, error: membershipError } = await supabase.from("channel_members").select("channel_id,role").eq("user_id", currentUserId);
  if (membershipError) throw new Error(requestErrorMessage(membershipError, "Channel memberships could not be loaded."));
  const joinedIds = new Set((memberships ?? []).map(member => member.channel_id));

  return Promise.all(data.map(async (row) => ({
    id: String(row.id),
    ownerId: String(row.owner_id),
    title: String(row.title ?? "Peefit Channel"),
    handle: String(row.handle ?? "@peefit"),
    description: String(row.description ?? ""),
    category: String(row.category ?? "Wellness"),
    visibility: toVisibility(row.visibility),
    requiresApproval: row.visibility === "approval" || Boolean(row.requires_approval),
    commentsEnabled: row.comments_enabled !== false,
    reactionsEnabled: row.reactions_enabled !== false,
    coverImage: row.cover_image ? String(row.cover_image) : "",
    avatarImage: await resolveChannelPhoto(row.avatar_image).catch(()=>""),
    memberCount: Number(row.member_count ?? 0),
    postCount: Number(row.post_count ?? 0),
    engagementScore: Number(row.engagement_score ?? 0),
    isJoined: String(row.owner_id) === currentUserId || joinedIds.has(String(row.id)),
    isOwner: String(row.owner_id) === currentUserId,
    isModerator: (memberships ?? []).some(member=>member.channel_id===row.id&&member.role==="moderator"),
    isVerified: Boolean(row.is_verified),
    educatorEligible: Number(row.member_count ?? 0) >= 1000,
    createdAt: String(row.created_at ?? now())
  } satisfies Channel)));
}

async function loadRemoteChannelPosts(channelId: string) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("channel_posts")
    .select("id,channel_id,author_id,content,media_urls,post_type,pinned,comments_enabled,likes_count,comments_count,created_at")
    .eq("channel_id", channelId)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  if (!data) return [];

  return Promise.all(data.map(mapChannelPost));
}

async function mapChannelPost(row: any): Promise<ChannelPost> {
  const { data: author } = await supabase!.rpc("get_linked_profile", { p_profile_id: row.author_id });
  const identity = Array.isArray(author) ? author[0] : author;
  let mediaUrl = Array.isArray(row.media_urls) ? row.media_urls[0] : undefined;
  if (mediaUrl?.startsWith("storage://channel-media/")) { const signed = await supabase!.storage.from("channel-media").createSignedUrl(mediaUrl.slice("storage://channel-media/".length), 600); if (signed.error) throw signed.error; mediaUrl = signed.data.signedUrl; }
  if (mediaUrl && /^(file|content):/.test(mediaUrl)) {
    // Recover earlier phone-only publications on the original publisher's device.
    // An unavailable local file must not hide the rest of the channel history.
    const owner = (await supabase!.auth.getUser()).data.user?.id;
    try {
      if (owner !== row.author_id || row.post_type !== "image") throw new Error("Original publisher required");
      const path = `${owner}/${row.channel_id}/legacy-${encodeURIComponent(row.id)}/photo.jpg`;
      const files = await supabase!.storage.from("channel-media").list(`${owner}/${row.channel_id}/legacy-${encodeURIComponent(row.id)}`, { search: "photo.jpg" });
      if (files.error) throw files.error;
      if (!files.data?.some(file => file.name === "photo.jpg")) await uploadCommunityFile(mediaUrl, path, "image/jpeg", undefined, "channel-media");
      const reference = `storage://channel-media/${path}`;
      const update = await supabase!.from("channel_posts").update({ media_urls: [reference] }).eq("id", row.id).eq("channel_id", row.channel_id).eq("author_id", owner);
      if (update.error) throw update.error;
      const signed = await supabase!.storage.from("channel-media").createSignedUrl(path,600);
      if (signed.error) throw signed.error;
      mediaUrl = signed.data.signedUrl;
    } catch { mediaUrl = undefined; }
  }
  const references: string[] = Array.isArray(row.media_urls) ? row.media_urls : [];
  const mediaItems: PostMediaItem[] = await Promise.all(references.map(async (ref,index) => {
    const storagePath=ref.startsWith("storage://channel-media/")?ref.slice("storage://channel-media/".length):undefined;
    if(index === 0)return {storagePath,storageBucket:storagePath?"channel-media":undefined,type:/\.(mp4|mov|m4v)(?:\?|$)/i.test(ref)?"video":"image",uri:mediaUrl ?? ""};
    let uri=ref;
    if(ref.startsWith("storage://channel-media/")){const result=await supabase!.storage.from("channel-media").createSignedUrl(ref.slice("storage://channel-media/".length),600);if(result.error)throw result.error;uri=result.data.signedUrl;}
    if(/^(file|content):/.test(uri))uri="";
    return {storagePath,storageBucket:storagePath?"channel-media":undefined,type:/\.(mp4|mov|m4v)(?:\?|$)/i.test(ref)?"video":"image",uri};
  }));
  return ({
    id: String(row.id),
    channelId: String(row.channel_id),
    authorId: String(row.author_id),
    authorName: identity?.full_name ?? "",
    authorAvatar: identity?.avatar_url ?? undefined,
    type: toPostType(row.post_type),
    content: String(row.content ?? ""),
    mediaUrl,
    mediaItems,
    pinned: Boolean(row.pinned),
    commentsEnabled: row.comments_enabled !== false,
    likes: Number(row.likes_count ?? 0),
    comments: [],
    liked: false,
    saved: false,
    createdAt: String(row.created_at ?? now())
  } satisfies ChannelPost);
}

function toVisibility(value: unknown): ChannelVisibility {
  return value === "approval" || value === "private" || value === "open" ? value : "open";
}

function toPostType(value: unknown): ChannelPostType {
  return value === "image" || value === "video" || value === "poll" || value === "challenge" || value === "announcement" ? value : "text";
}

export type ChannelPostCursor = { time: string; id: string };
export async function loadChannelPostPage(channelId: string, cursor?: ChannelPostCursor) {
  if (!supabase) throw new Error("Channel service unavailable");
  const owner = (await supabase.auth.getUser()).data.user?.id;
  if (!owner) throw new Error("Sign in required");
  const { data, error } = await supabase.rpc("get_channel_post_page", { target: channelId, before_time: cursor?.time ?? null, before_id: cursor?.id ?? null });
  if (error || !data) throw error ?? new Error("Channel unavailable");
  const rows = data.items as any[];
  const posts = await Promise.all(rows.slice(0,20).map(mapChannelPost));
  const pinned = data.pinned ? await mapChannelPost(data.pinned) : undefined;
  if ((await supabase.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
  const last = rows[19];
  return { posts, pinned, total: Number(data.total), next: rows.length > 20 ? { time: last.created_at, id: last.id } : undefined };
}
export async function loadChannelPost(channelId: string, id: string) {
  if (!supabase) throw new Error("Channel service unavailable");
  const { data, error } = await supabase.from("channel_posts").select("*").eq("channel_id",channelId).eq("id",id).maybeSingle();
  if (error) throw error;
  return data ? mapChannelPost(data) : null;
}
