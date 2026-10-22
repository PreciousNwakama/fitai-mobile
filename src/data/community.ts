import { retainPostAttempt, finishPostAttempt } from "../services/PostAttemptService";
import { readPostLikes } from "../services/PostLikeService";
import { beginStoryBatchDraft, updateStoryBatchDraft, publishStoryBatch, type StoryBatchOptions } from "../services/StoryBatchService";
import { resolvePostMedia, type PostMediaItem } from "../utils/communityPostMedia";
import { MAX_POST_MEDIA, postMediaTypes, uploadPostMediaBatch } from "../utils/postMedia";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";

import { supabase } from "../lib/supabase";
import { uploadCommunityFile, validateCommunityFile } from "../services/CommunityUploadService";
import { preparePostVideo } from "../services/VideoPreparationService";
import { requestErrorMessage } from "../utils/requestError";
import type { AudienceSelection } from "./privacy";
import { isSharedLocation, type SharedLocation } from "../services/LocationSharingService";

export type CommunityCategory = "All" | "Recipes" | "Workouts" | "Nutrition" | "Motivation" | "General";

export type CommunityComment = {
  id: string;
  userId?: string;
  authorName: string;
  authorHandle?: string;
  avatarUrl?: string;
  text: string;
  createdAt: string;
  parentCommentId?: string;
  likes?: number;
  liked?: boolean;
  pinned?: boolean;
  pinnedAt?: string;
};

export type CommunityPost = {
  id: string;
  userId?: string;
  authorHandle?: string;
  authorName: string;
  authorInitials: string;
  category: Exclude<CommunityCategory, "All">;
  categories?: Array<Exclude<CommunityCategory, "All">>;
  title: string;
  body: string;
  createdAt: string;
  likes: number;
  comments: CommunityComment[];
  saved: boolean;
  liked: boolean;
  accentColor: string;
  avatarUrl?: string;
  imageUrl?: string;
  imageStoragePath?: string;
  imageTall?: boolean;
  mediaType?: "image" | "video";
  mediaItems?: PostMediaItem[];
  publicationRefreshPending?: boolean;
  repostedFrom?: string;
  reposted?: boolean;
  repostId?: string;
  repostedById?: string;
  repostedByName?: string;
  repostedByHandle?: string;
  repostedAt?: string;
  feedKey?: string;
  audience?: AudienceSelection;
  isPremium?: boolean;
  location?: SharedLocation;
  followingAuthor?: boolean;
  feedback?: "interested" | "not_interested";
  visibilitySource?: "following" | "friend" | "category" | "repost" | "author_interest" | "community";
};

export type CommunityStory = {
  batchId?: string;
  frameIndex?: number;
  durationMs?: number;
  id: string;
  userId: string;
  userName: string;
  avatarUrl?: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  mediaStoragePath?: string;
  caption?: string;
  createdAt: string;
  expiresAt: string;
  audience?: AudienceSelection;
  sharedPostId?: string;
  sharedPost?: CommunityPost;
};

export const communityCategories: CommunityCategory[] = ["All", "Recipes", "Workouts", "Nutrition", "Motivation", "General"];

const communityPostsKey = "fitai:community:posts";
const communityMediaBucket = "community-media";
const allowDevelopmentSocialSeeds = __DEV__ && process.env.EXPO_PUBLIC_ENABLE_SOCIAL_SEED_DATA === "true";

const mockCommunityPosts: CommunityPost[] = [
  {
    id: "local-protein-breakfast",
    authorName: "Sarah Chen",
    authorInitials: "SC",
    category: "Nutrition",
    title: "Just mastered this high-protein poke bowl",
    body: "Perfect for post-workout recovery. Fresh, filling, and still light enough to keep the afternoon moving.",
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    likes: 1200,
    comments: [
      {
        id: "local-protein-breakfast-1",
        authorName: "Jordan",
        text: "That bowl looks unreal. Saving this for tomorrow.",
        createdAt: new Date(Date.now() - 1000 * 60 * 80).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#10b981",
    avatarUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuBZRmaqEKflhpj3Bt2syfHgXarZog8yBWe4wU-VyDk-pRG1D7_WGG7SqoPzmLmEE65_OlMQI7-JU-eZvcW7yjtfN5fVv6Etx9BuKowUoS11B9yVJ8rE0exCakT_02QE81YAp2AK6u-oGZy8YAdtbDZX_ONQUSlDrss-REENurtMmTfpUwSaOcTNjjQayoYIKMshLeomYeemvCn0DuAvh4xnjRI-h1GzE98mT0PLymejVjk8lfWiGfvse-SETqnORHRPh2l_zz8iY-4",
    imageUrl: "https://lh3.googleusercontent.com/aida/AP1WRLskQeTp7B-oz7K5nYBiBPuz88d3s1upbyFRsFtgmtDzntJh9L48XI-DdfWQN8aRplHWf3oC_n26A3Go2FQhWdCk2MvTDIb1SDMPpr5kFmiYQDXDluBjJvrXaccwfJ479OE0exNe-ybyMaKB8GBs1fUXAtpdMLaSbV9283ykq4vyzpP_j1TuMSrT2nErvlZEkFjaSL0lSnubeEWYw89KgWega3uOIHniS8ALeGL30wjy8GReUEEKc_PqrAM"
  },
  {
    id: "local-zone-two-run",
    authorName: "Marcus Vane",
    authorInitials: "MV",
    category: "Workouts",
    title: "Late-night city run",
    body: "Nothing beats the feeling of a late-night run in the city. The energy is unmatched tonight. Stay focused, stay moving.",
    createdAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
    likes: 3500,
    comments: [],
    saved: true,
    liked: true,
    accentColor: "#8b5cf6",
    avatarUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuDyA-rLpbyKU414pE19f8nAuAOltVaiAwPZ4lXnsrklsiiGyibtyFJX1ib6gOd_9SES7HpY8im8BV22y49ynMceElCgVeKlUqS6DJ1w7rF2U2CmRvCLWJy_IW5SduEfzuS1Ew_6eGAhpmfHml4umb_d3YkEyMS26KZM2rea0RjuUZvJsh84VntpYXJ6elgHty5CyIb-qaHA6J-a5kY9vCEKEfKATrS2EZ45miCG6x7j7AOgTPUHQZidjdO1_-MRhaewI8BGQrGfTCw",
    imageUrl: "https://lh3.googleusercontent.com/aida/AP1WRLvTgKAFeW2rqs_bPYVZtiepziyQx440cgFA0zPWg-F8p6POj118kmKJKeUPy5KRaWt1zEousqTTuX7db7CgCiikn_pwyKDK0yw9dW3RpRrcVa5WYCewGIlyVV1pkikGttkyc-VVqNI59kgg9mUZjG45Wp-HGdHTMl_jslxZPUKZ-Zs8fVuKAt_roImpX-R2Y6J2wlV7oWqtMoaNJXRX1fOmHxhQb0TtbDM7hoSWzEbgD4b4wHwHqoVBDX4",
    imageTall: true
  },
  {
    id: "local-weekly-checkin",
    authorName: "Elena Rossi",
    authorInitials: "ER",
    category: "Motivation",
    title: "Consistency is the silent engine of greatness.",
    body: "Just a reminder for anyone struggling with their routine today. Even a 10-minute walk counts as showing up. You've got this!",
    createdAt: new Date(Date.now() - 1000 * 60 * 220).toISOString(),
    likes: 942,
    comments: [
      {
        id: "local-weekly-checkin-1",
        authorName: "Peefit",
        text: "That is exactly the kind of streak worth protecting.",
        createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#ff7a90",
    avatarUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuBIhgrTfozsN_DtXgnzzgxnLJnwyfuE-BENJCcp-M0FOiZ8df2xZB8dDrIL5mqgdt-BcPbvH3TFDRpswKKUArgPzruB4xSoZzdST_PBqMqC86-Gm1xK-saHtj-TS2G_-2_MGAbVDdtk86txXKmSbbEaknMU09JCLwGRsPZ6eD38LY_6COhPahBXvXHimsLyXFVfb_xMJX4-fURPvQr_SBCb_GC--OvPVCPAsSjrOBJJnr6NvhktrppzqNLhxRRijwjaQyNfpZg23b0"
  },
  {
    id: "local-first-5k",
    authorName: "Noah James",
    authorInitials: "NJ",
    category: "Workouts",
    categories: ["Workouts", "Motivation"],
    title: "First 5K without stopping",
    body: "Started with 8-minute walk breaks three weeks ago. Today I finished steady and still had enough energy to stretch after.",
    createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    likes: 684,
    comments: [
      {
        id: "local-first-5k-1",
        authorName: "Ava",
        text: "That progression is inspiring. Congrats!",
        createdAt: new Date(Date.now() - 1000 * 60 * 32).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#8b5cf6",
    avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=85",
    imageUrl: "https://images.unsplash.com/photo-1486218119243-13883505764c?auto=format&fit=crop&w=1200&q=85"
  },
  {
    id: "local-meal-prep",
    authorName: "Priya Nair",
    authorInitials: "PN",
    category: "Recipes",
    categories: ["Recipes", "Nutrition"],
    title: "Three lunches from one tray bake",
    body: "Chicken, chickpeas, peppers, and sweet potatoes. The trick was weighing everything after cooking so the logs stayed honest.",
    createdAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
    likes: 2100,
    comments: [
      {
        id: "local-meal-prep-1",
        authorName: "Maya",
        text: "This is exactly the kind of meal prep I can repeat.",
        createdAt: new Date(Date.now() - 1000 * 60 * 370).toISOString()
      },
      {
        id: "local-meal-prep-2",
        authorName: "Peefit Coach",
        text: "Great balance of protein, fiber, and slow carbs.",
        createdAt: new Date(Date.now() - 1000 * 60 * 340).toISOString()
      }
    ],
    saved: true,
    liked: false,
    accentColor: "#47d6ff",
    avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=320&q=85",
    imageUrl: "https://images.unsplash.com/photo-1543352634-a1c51d9f1fa7?auto=format&fit=crop&w=1200&q=85"
  },
  {
    id: "local-steps-streak",
    authorName: "Daniel Okafor",
    authorInitials: "DO",
    category: "General",
    categories: ["General", "Motivation"],
    title: "Tiny win: 7-day step streak",
    body: "I stopped waiting for perfect gym days. Ten minutes after dinner got me over the line every night this week.",
    createdAt: new Date(Date.now() - 1000 * 60 * 760).toISOString(),
    likes: 811,
    comments: [],
    saved: false,
    liked: true,
    accentColor: "#cebdff",
    avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=320&q=85"
  },
  {
    id: "local-recovery-reset",
    authorName: "Elena Rodriguez",
    authorInitials: "ER",
    category: "Workouts",
    categories: ["Workouts", "General"],
    title: "Recovery day still counts",
    body: "Mobility, hydration, and an early night. Recovery is not skipping progress, it is protecting tomorrow's session.",
    createdAt: new Date(Date.now() - 1000 * 60 * 1100).toISOString(),
    likes: 1450,
    comments: [
      {
        id: "local-recovery-reset-1",
        authorName: "Nina",
        text: "Needed this reminder today.",
        createdAt: new Date(Date.now() - 1000 * 60 * 980).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#8b5cf6",
    avatarUrl: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=320&q=85",
    imageUrl: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=85"
  },
  {
    id: "local-beginner-question",
    authorName: "Mia Carter",
    authorInitials: "MC",
    category: "General",
    title: "Beginner question: how sore is too sore?",
    body: "I am two weeks in and learning the difference between a hard workout and doing too much. What signs do you watch for?",
    createdAt: new Date(Date.now() - 1000 * 60 * 1500).toISOString(),
    likes: 377,
    comments: [
      {
        id: "local-beginner-question-1",
        authorName: "Coach Sarah",
        text: "Sharp pain, joint pain, or soreness that worsens after warmup means back off and recover.",
        createdAt: new Date(Date.now() - 1000 * 60 * 1320).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#cebdff",
    avatarUrl: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=320&q=85"
  },
  {
    id: "local-hydration-check",
    authorName: "Peefit Coach",
    authorInitials: "FA",
    category: "Nutrition",
    title: "Hydration check before cravings",
    body: "If energy dips late afternoon, try water plus protein before assuming you need a big snack. Your log tells a better story when you pause first.",
    createdAt: new Date(Date.now() - 1000 * 60 * 1900).toISOString(),
    likes: 969,
    comments: [],
    saved: true,
    liked: false,
    accentColor: "#10b981"
  }
];

export async function loadCommunityPosts(): Promise<CommunityPost[]> {
  const remotePosts = await loadRemoteCommunityPosts();
  if (remotePosts) {
    return remotePosts;
  }

  if (!allowDevelopmentSocialSeeds) return [];
  const storedPosts = await AsyncStorage.getItem(communityPostsKey);
  if (!storedPosts) {
    return mockCommunityPosts;
  }

  try {
    const parsedPosts = JSON.parse(storedPosts);
    return Array.isArray(parsedPosts) ? parsedPosts as CommunityPost[] : mockCommunityPosts;
  } catch {
    return mockCommunityPosts;
  }
}

export async function saveCommunityPosts(posts: CommunityPost[]) {
  await AsyncStorage.setItem(communityPostsKey, JSON.stringify(posts));
}

export async function deleteCommunityPost(postId: string) {
  const user = await getCurrentSupabaseUser();
  if (supabase && user && !isLocalOnlyPostId(postId)) {
    const { data: assets, error: assetsError } = await supabase
      .from("community_media_assets")
      .select("object_path,bucket_id")
      .eq("content_type", "post")
      .eq("content_id", postId)
      .eq("owner_id", user.id);
    if (assetsError) throw assetsError;

    const { data: deleted, error } = await supabase
      .from("community_posts")
      .delete()
      .eq("id", postId)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!deleted) throw new Error("This post could not be deleted or does not belong to you.");

    const assetsByBucket = new Map<string, string[]>();
    for (const asset of assets ?? []) {
      const bucket = String(asset.bucket_id ?? communityMediaBucket);
      const paths = assetsByBucket.get(bucket) ?? [];
      paths.push(String(asset.object_path));
      assetsByBucket.set(bucket, paths);
    }
    await Promise.all(Array.from(assetsByBucket, ([bucket, paths]) => supabase!.storage.from(bucket).remove(paths)));
    if (assets?.length) {
      const { error: cleanupError } = await supabase
        .from("community_media_assets")
        .delete()
        .eq("content_type", "post")
        .eq("content_id", postId)
        .eq("owner_id", user.id);
      if (cleanupError) console.warn("Post media metadata cleanup failed", cleanupError.message);
    }
    return loadCommunityPosts();
  }

  if (!allowDevelopmentSocialSeeds) throw new Error("Deleting posts requires an online Peefit account.");
  const currentPosts = await loadCommunityPosts();
  const post = currentPosts.find((item) => item.id === postId);
  if (!post || (post.userId && user?.id && post.userId !== user.id)) throw new Error("This post could not be deleted or does not belong to you.");
  const nextPosts = currentPosts.filter((item) => item.id !== postId);
  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function createCommunityPost(input: {
  publicationId?:string;
  expectedOwner?:string;
  authorName: string;
  category?: Exclude<CommunityCategory, "All">;
  categories?: Array<Exclude<CommunityCategory, "All">>;
  title?: string;
  body: string;
  imageUris?: string[];
  onPublishing?:()=>void;
  onMediaProgress?: (completed: number, total: number) => void;
  onPreparationProgress?: (progress:number)=>void;
  preparationSignal?: AbortSignal;
  mediaTypes?: Array<"image" | "video">;
  mediaType?: "image" | "video";
  audience?: AudienceSelection;
  isPremium?: boolean;
  location?: SharedLocation;
}) {
  if ((input.imageUris?.length ?? 0) > MAX_POST_MEDIA) throw new Error(`Choose up to ${MAX_POST_MEDIA} photos or videos.`);
  postMediaTypes(input.imageUris ?? [], input.mediaTypes, input.mediaType);
  if (input.location != null && !isSharedLocation(input.location)) {
    throw Object.assign(new Error("Invalid post location"), {code:"POST_LOCATION_INVALID"});
  }
  const selectedCategories = normalizePostCategories(input.categories?.length ? input.categories : input.category ? [input.category] : ["Motivation"]);
  const primaryCategory = selectedCategories[0];
  const user = await getCurrentSupabaseUser();
  if (supabase && user) {
    if(input.expectedOwner && user.id!==input.expectedOwner)throw Object.assign(new Error("Account changed"),{code:"POST_ACCOUNT_CHANGED"});
    const attempt = input.publicationId ? {id:input.publicationId,uris:input.imageUris??[]} : await retainPostAttempt(user.id, JSON.stringify({body:input.body,audience:input.audience,premium:input.isPremium,categories:selectedCategories,uris:input.imageUris,types:input.mediaTypes,location:input.location}), input.imageUris ?? []).catch(error=>{throw Object.assign(new Error("Draft retention failed"),{code:"POST_RETAIN_FAILED",stage:"retain"});});
    const mediaUploads = await uploadCommunityImages(attempt.uris, user.id, input.mediaType, input.mediaTypes, input.onMediaProgress, input.onPreparationProgress, input.preparationSignal, attempt.id);
    const mediaUrls = mediaUploads.map((upload) => upload.reference);
    if(input.preparationSignal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
    if((await getCurrentSupabaseUser())?.id!==user.id)throw Object.assign(new Error("Account changed"),{code:"POST_ACCOUNT_CHANGED",stage:"publish"});
    input.onPublishing?.();
    const { data: postId, error } = await supabase.rpc("publish_community_post", { p_post: {
      id: attempt.id,
      content: `__peefit_body_v2__\n${input.body.trim()}`,
      location: input.location ?? null,
      media_urls: mediaUrls,
      category: toDbCategory(primaryCategory),
      post_type: toDbPostType(primaryCategory),
      audience_scope: input.audience?.scope ?? "friends",
      audience_exclusions: input.audience?.excludedFriendIds ?? [],
      audience_allowlist: input.audience?.allowedFriendIds ?? [],
      is_premium: Boolean(input.isPremium)
    } });
    if (error || typeof postId !== "string") {
      // Keep uploaded objects for the same durable attempt on retry.
      throw Object.assign(new Error(requestErrorMessage(error, "Peefit could not publish this post.")), {code:error?.code,stage:"publish"});
    }
    await finishPostAttempt(user.id,attempt.id).catch(()=>undefined);
    const mediaItems = await resolvePostMedia(mediaUrls, resolveMediaReference);
    const authorName = input.authorName.trim() || user.user_metadata?.full_name || "Peefit Member";
    const published: CommunityPost = {
      id: postId, userId: user.id, authorName, authorInitials: buildInitials(authorName),
      authorHandle: user.user_metadata?.handle, avatarUrl: user.user_metadata?.avatar_url,
      category: primaryCategory, categories: selectedCategories, title: input.title ?? "", body: input.body.trim(),
      createdAt: new Date().toISOString(), likes: 0, comments: [], saved: false, liked: false,
      accentColor: getCategoryAccent(primaryCategory), mediaItems, imageUrl: mediaItems[0]?.uri || undefined,
      imageStoragePath: mediaItems[0]?.storagePath, mediaType: mediaItems[0]?.type,
      audience: input.audience, isPremium: Boolean(input.isPremium), location: input.location
    };
    // Feed/identity refresh is independent from the confirmed publication.
    let refreshPending = false;
    const refreshed = await loadCommunityPosts().catch(() => { refreshPending = true; return [] as CommunityPost[]; });
    published.publicationRefreshPending = refreshPending;
    const existing = refreshed.find(post => post.id === postId);
    const confirmed = existing ? { ...existing, authorName: existing.authorName === "Peefit Member" ? authorName : existing.authorName,
      mediaItems: mediaItems.map((item,index) => existing.mediaItems?.[index]?.uri ? existing.mediaItems[index] : item) } : published;
    return [confirmed, ...refreshed.filter(post => post.id !== postId)];
  }

  if (!allowDevelopmentSocialSeeds) throw new Error("Community posting requires an online Peefit account.");
  const currentPosts = await loadCommunityPosts();
  const nextPost: CommunityPost = {
    id: `local-${Date.now()}`,
    userId: user?.id,
    authorName: input.authorName,
    authorInitials: buildInitials(input.authorName),
    category: primaryCategory,
    categories: selectedCategories,
    title: input.title ?? "",
    body: input.body,
    createdAt: new Date().toISOString(),
    likes: 0,
    comments: [],
    saved: false,
    liked: false,
    accentColor: getCategoryAccent(primaryCategory),
    imageUrl: input.imageUris?.[0],
    audience: input.audience ?? { scope: "friends" },
    isPremium: Boolean(input.isPremium)
    ,location: input.location
  };
  const nextPosts = [nextPost, ...currentPosts];

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function repostCommunityPost(postId: string, authorName: string) {
  const user = await getCurrentSupabaseUser();
  if (supabase && user && !isLocalOnlyPostId(postId)) {
    const { data: existing, error: lookupError } = await supabase.from("community_reposts").select("id").eq("user_id", user.id).eq("post_id", postId).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing?.id) {
      const { error } = await supabase.from("community_reposts").delete().eq("id", existing.id).eq("user_id", user.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("community_reposts").upsert({ user_id: user.id, post_id: postId }, { onConflict: "user_id,post_id", ignoreDuplicates: true });
      if (error) throw error;
    }
    return loadCommunityPosts();
  }

  if (!allowDevelopmentSocialSeeds) throw new Error("Reposting requires an online Peefit account.");
  const currentPosts = await loadCommunityPosts();
  const originalPost = currentPosts.find((post) => post.id === postId);
  if (!originalPost) return currentPosts;
  if (originalPost.reposted) {
    const nextPosts = currentPosts.filter((post) => post.feedKey !== `local-repost:${postId}`).map((post) => post.id === postId ? { ...post, reposted: false } : post);
    await saveCommunityPosts(nextPosts);
    return nextPosts;
  }
  const repost: CommunityPost = {
    ...originalPost,
    feedKey: `local-repost:${postId}`,
    reposted: true,
    repostedById: user?.id,
    repostedByName: authorName,
    repostedAt: new Date().toISOString()
  };
  const nextPosts = [repost, ...currentPosts.map((post) => post.id === postId ? { ...post, reposted: true } : post)];

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function recordPremiumPostView(postId: string, creatorId?: string) {
  if (!supabase || !isUuid(postId)) return;
  const user = await getCurrentSupabaseUser();
  if (!user) return;
  await supabase.from("premium_content_engagement").upsert({
    user_id: user.id,
    creator_id: creatorId && isUuid(creatorId) ? creatorId : null,
    content_type: "post",
    content_id: postId,
    action: "view"
  }, { onConflict: "user_id,content_type,content_id,action", ignoreDuplicates: true });
}

export async function toggleCommunityLike(postId: string) {
  const user = await getCurrentSupabaseUser();
  if (supabase && user && !isLocalOnlyPostId(postId)) {
    const { data: existingLike } = await supabase
      .from("community_likes")
      .select("id")
      .eq("post_id", postId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string }>();

    if (existingLike) {
      const { error } = await supabase.from("community_likes").delete().eq("id", existingLike.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("community_likes").insert({ post_id: postId, user_id: user.id });
      if (error) throw error;
    }

    await refreshRemotePostCounts(postId);
    return loadCommunityPosts();
  }

  const currentPosts = await loadCommunityPosts();
  const nextPosts = currentPosts.map((post) => {
    if (post.id !== postId) {
      return post;
    }

    return {
      ...post,
      liked: !post.liked,
      likes: post.liked ? Math.max(post.likes - 1, 0) : post.likes + 1
    };
  });

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function toggleCommunitySave(postId: string) {
  const user = await getCurrentSupabaseUser();
  if (supabase && user && !isLocalOnlyPostId(postId)) {
    const { data: existingSave, error: findError } = await supabase
        .from("user_saves")
        .select("id")
        .eq("user_id", user.id)
        .eq("content_type", "post")
        .eq("content_id", postId)
        .maybeSingle<{ id: string }>();

    if (findError) throw findError;

    if (existingSave) {
      const { error } = await supabase.from("user_saves").delete().eq("id", existingSave.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("user_saves").insert({ user_id: user.id, content_type: "post", content_id: postId });
      if (error) throw error;
    }
    return loadCommunityPosts();
  }

  const currentPosts = await loadCommunityPosts();
  const nextPosts = currentPosts.map((post) => post.id === postId ? { ...post, saved: !post.saved } : post);

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function addCommunityComment(postId: string, authorName: string, text: string, parentCommentId?: string) {
  const user = await getCurrentSupabaseUser();
  if (supabase && user && !isLocalOnlyPostId(postId)) {
    const payload = {
      post_id: postId,
      user_id: user.id,
      content: text.trim(),
      ...(parentCommentId ? { parent_comment_id: parentCommentId } : {})
    };
    let { data: inserted, error } = await supabase.from("community_comments").insert(payload).select("id,post_id,user_id,content,created_at,parent_comment_id").single();

    // Older deployments can still accept ordinary comments while the new
    // threaded-comment migration is being rolled out.
    if (error && parentCommentId && /parent_comment_id/i.test(error.message)) {
      ({ data: inserted, error } = await supabase.from("community_comments").insert({ post_id: postId, user_id: user.id, content: text.trim() }).select("id,post_id,user_id,content,created_at,parent_comment_id").single());
    }

    if (error) throw error;
    if (!inserted) throw new Error("Comment was saved without a returned record.");
    await refreshRemotePostCounts(postId);
    const posts = await loadCommunityPosts();
    return { posts, comment: { id: String(inserted.id), userId: String(inserted.user_id), authorName, text: String(inserted.content), createdAt: String(inserted.created_at), parentCommentId: inserted.parent_comment_id ? String(inserted.parent_comment_id) : undefined, likes: 0, liked: false } satisfies CommunityComment };
  }

  const currentPosts = await loadCommunityPosts();
  const nextPosts = currentPosts.map((post) => {
    if (post.id !== postId) {
      return post;
    }

    return {
      ...post,
      comments: [
        ...post.comments,
        {
          id: `${postId}-${Date.now()}`,
          authorName,
          text,
          createdAt: new Date().toISOString(),
          parentCommentId
        }
      ]
    };
  });

  await saveCommunityPosts(nextPosts);
  const comment = nextPosts.find((post) => post.id === postId)?.comments.at(-1);
  return { posts: nextPosts, comment };
}

export async function setCommunityCommentLike(commentId: string, liked: boolean, expectedUserId?: string) {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) throw new Error("Sign in to like comments.");
  if (expectedUserId && user.id !== expectedUserId) throw new Error("Comment like session changed.");
  const result = liked
    ? await supabase.from("community_comment_likes").upsert({ comment_id: commentId, user_id: user.id }, { onConflict: "comment_id,user_id", ignoreDuplicates: true })
    : await supabase.from("community_comment_likes").delete().eq("comment_id", commentId).eq("user_id", user.id);
  if (result.error) throw result.error;
}

export async function editCommunityComment(commentId: string, text: string) {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) throw new Error("Sign in to edit comments.");
  const { error } = await supabase.from("community_comments").update({ content: text.trim() }).eq("id", commentId).eq("user_id", user.id);
  if (error) throw error;
  return loadCommunityPosts();
}

export async function deleteCommunityComment(commentId: string, postId: string, expectedUserId?: string): Promise<void> {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) throw new Error("Sign in to delete comments.");
  if(expectedUserId&&user.id!==expectedUserId)throw new Error("Comment delete account changed.");
  const { data, error } = await supabase.from("community_comments").delete().eq("id", commentId).eq("post_id",postId).eq("user_id", user.id).select("id");
  if (error) throw error;
  if(!data?.length){
    const remaining=await supabase.from("community_comments").select("id").eq("id",commentId).eq("post_id",postId).maybeSingle();
    if(remaining.error)throw remaining.error;
    if(remaining.data)throw new Error("Comment deletion was not authorized.");
  }
  // A confirmed delete (including a lost-ack retry) must not fail because an
  // unrelated feed/media read or ancillary count refresh failed afterward.
  await refreshRemotePostCounts(postId).catch(()=>undefined);
}

export async function setCommunityCommentPinned(commentId: string, postId: string, pinned: boolean) {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) throw new Error("Sign in to manage pinned comments.");
  const query = pinned
    ? supabase.from("community_comment_pins").insert({ comment_id: commentId, post_id: postId, pinned_by: user.id })
    : supabase.from("community_comment_pins").delete().eq("comment_id", commentId).eq("post_id", postId);
  const { error } = await query;
  if (error && !(pinned && error.code === "23505")) throw error;
  return loadCommunityPosts();
}

const viewedStoriesKey = "fitai:community:viewed-stories";

export async function getViewedCommunityStoryIds(userId?: string) {
  const key = `${viewedStoriesKey}:${userId ?? "anonymous"}`;
  try {
    const value = await AsyncStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export async function markCommunityStoryViewed(storyId: string, userId?: string) {
  const key = `${viewedStoriesKey}:${userId ?? "anonymous"}`;
  const current = await getViewedCommunityStoryIds(userId);
  if (!current.includes(storyId)) await AsyncStorage.setItem(key, JSON.stringify([...current, storyId]));
}

export async function loadCommunityStories(): Promise<CommunityStory[] | null> {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) return null;

  const { data, error } = await supabase
    .from("community_stories")
    .select("id,user_id,media_type,media_url,caption,created_at,expires_at,audience_scope,audience_exclusions,audience_allowlist,shared_post_id,batch_id,frame_index,duration_ms")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: true }).order("batch_id", { ascending: true, nullsFirst: true }).order("frame_index", { ascending: true, nullsFirst: true });
  if (error || !data) return null;
  if (!data.length) return [];

  const authorIds = Array.from(new Set(data.map((story) => story.user_id as string).filter(Boolean)));
  const profiles = await loadPublicProfiles(authorIds);
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const linkedPostIds = new Set(data.map((story) => story.shared_post_id as string | null).filter(Boolean));
  const linkedPosts = linkedPostIds.size ? await loadCommunityPosts() : [];
  const linkedPostById = new Map(linkedPosts.filter((post) => linkedPostIds.has(post.id)).map((post) => [post.id, post]));
  return Promise.all(data.map(async (story) => {
    const sharedPostId = story.shared_post_id as string | null;
    const sharedPost = sharedPostId ? linkedPostById.get(sharedPostId) : undefined;
    const resolved = story.media_url ? await resolveMediaReference(story.media_url as string) : { imageUrl: sharedPost?.imageUrl, imageStoragePath: sharedPost?.imageStoragePath };
    const profile = profileById.get(story.user_id as string);
    return {
      id: story.id as string,
      batchId: (story.batch_id as string | null) ?? undefined,
      frameIndex: story.frame_index == null ? undefined : Number(story.frame_index),
      durationMs: story.duration_ms == null ? undefined : Number(story.duration_ms),
      userId: story.user_id as string,
      userName: profile?.full_name ?? "Peefit Member",
      avatarUrl: profile?.avatar_url ?? undefined,
      mediaType: (story.media_type as "image" | "video") ?? "image",
      mediaUrl: resolved.imageUrl ?? (String(story.media_url).startsWith("storage://") ? "" : story.media_url as string),
      mediaStoragePath: resolved.imageStoragePath,
      caption: (story.caption as string | null) ?? undefined,
      createdAt: story.created_at as string,
      expiresAt: story.expires_at as string,
      audience: {
        scope: (story.audience_scope as AudienceSelection["scope"]) ?? "friends",
        excludedFriendIds: Array.isArray(story.audience_exclusions) ? story.audience_exclusions as string[] : undefined,
        allowedFriendIds: Array.isArray(story.audience_allowlist) ? story.audience_allowlist as string[] : undefined
      },
      sharedPostId: sharedPostId ?? undefined,
      sharedPost
    } satisfies CommunityStory;
  }));
}

export async function createCommunityStory(input: { batchId?: string; mediaType: "image" | "video"; uri: string; caption?: string; audience?: AudienceSelection; fileSize?: number; durationMs?: number; mimeType?: string } & StoryBatchOptions) {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) throw new Error("Sign in to publish a story");
  const audience = input.audience ?? { scope: "friends" as const };
  const id = input.batchId ?? (await beginStoryBatchDraft(user.id, { uri: input.uri, mediaType: input.mediaType, caption: input.caption, audience })).id;
  await updateStoryBatchDraft(user.id, id, input.caption ?? "", audience);
  await publishStoryBatch(user.id, id, input);
  // A feed refresh is independent from the confirmed atomic publication.
  return loadCommunityStories().catch(() => null);
}


export function filterCommunityPosts(posts: CommunityPost[], category: CommunityCategory) {
  return category === "All" ? posts : posts.filter((post) => post.category === category);
}

export function formatCommunityTime(value: string) {
  const diffMinutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));

  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h`;
  }

  return `${Math.round(diffHours / 24)}d`;
}

function buildInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "FA";
}

export async function loadAuthorizedCommunityPost(postId: string, expectedUserId: string) {
  if (!isUuid(postId)) throw new Error("Invalid post");
  const user = await getCurrentSupabaseUser();
  if (user?.id !== expectedUserId) throw new Error("Account changed");
  const rows = await loadRemoteCommunityPosts([postId]);
  if ((await getCurrentSupabaseUser())?.id !== expectedUserId) throw new Error("Account changed");
  return rows?.find(post => post.id === postId) ?? null;
}

async function loadRemoteCommunityPosts(targetIds?: string[]) {
  const user = await getCurrentSupabaseUser();
  if (!supabase || !user) {
    return null;
  }

  let postQuery = supabase
    .from("community_posts")
    .select("id,user_id,content,media_urls,post_type,category,likes_count,comments_count,created_at,audience_scope,audience_exclusions,audience_allowlist,is_premium,location")
    .order("created_at", { ascending: false });
  if (targetIds) postQuery = postQuery.in("id", targetIds);
  const { data: postRows, error: postError } = await postQuery;

  if (postError || !postRows) {
    throw postError ?? new Error("Posts could not be loaded.");
  }

  if (postRows.length === 0) return [];

  const postIds = postRows.map((post) => post.id as string);
  const repostResult = await supabase.from("community_reposts").select("id,user_id,post_id,created_at").in("post_id", postIds).order("created_at", { ascending: false });
  const repostRows = repostResult.error ? [] : (repostResult.data ?? []);
  const authorIds = Array.from(new Set([
    ...postRows.map((post) => post.user_id as string),
    ...repostRows.map((repost) => repost.user_id as string)
  ].filter(Boolean)));

  let commentResult = await supabase.from("community_comments").select("id,post_id,user_id,content,created_at,parent_comment_id").in("post_id", postIds).order("created_at", { ascending: true });
  if (commentResult.error && /parent_comment_id/i.test(commentResult.error.message)) {
    commentResult = await supabase.from("community_comments").select("id,post_id,user_id,content,created_at").in("post_id", postIds).order("created_at", { ascending: true }) as typeof commentResult;
  }
  if (commentResult.error) throw commentResult.error;
  const commentRows = commentResult.data ?? [];
  const commentIds = commentRows.map((comment) => comment.id as string);
  const [{ data: likedRows }, { data: savedRows }, commentLikesResult, commentPinsResult, feedbackResult, reportsResult, followsResult, friendsResult] = await Promise.all([
    supabase.from("community_likes").select("post_id").eq("user_id", user.id).in("post_id", postIds),
    supabase.from("user_saves").select("content_id").eq("user_id", user.id).eq("content_type", "post").in("content_id", postIds),
    commentIds.length ? supabase.from("community_comment_likes").select("comment_id,user_id").in("comment_id", commentIds) : Promise.resolve({ data: [] as Array<{ comment_id: string; user_id: string }>, error: null }),
    commentIds.length ? supabase.from("community_comment_pins").select("comment_id,pinned_at").in("comment_id", commentIds) : Promise.resolve({ data: [] as Array<{ comment_id: string; pinned_at: string }>, error: null }),
    supabase.from("community_post_feedback").select("post_id,author_id,category,signal").eq("user_id", user.id),
    supabase.from("community_post_reports").select("post_id").eq("reporter_id", user.id).in("post_id", postIds),
    supabase.from("social_follows").select("following_id").eq("follower_id", user.id).eq("status", "following"),
    supabase.from("friend_requests").select("requester_id,recipient_id").eq("status", "accepted").or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`)
  ]);
  if (commentLikesResult.error) throw commentLikesResult.error;
  const profileRows = await loadPublicProfiles(authorIds);

  const commentAuthorIds = Array.from(new Set((commentRows ?? []).map((comment) => comment.user_id as string).filter(Boolean)));
  const missingAuthorIds = commentAuthorIds.filter((id) => !authorIds.includes(id));
  const commentProfileRows = await loadPublicProfiles(missingAuthorIds);

  const profiles = new Map<string, { full_name?: string | null; avatar_url?: string | null; handle?: string | null }>();
  [...(profileRows ?? []), ...(commentProfileRows ?? [])].forEach((profile) => {
    profiles.set(profile.id as string, {
      full_name: profile.full_name as string | null,
      avatar_url: profile.avatar_url as string | null,
      handle: profile.handle as string | null
    });
  });

  const engagement = await readPostLikes(user.id, postIds);
  const likedPostIds = new Set((likedRows ?? []).map((like) => like.post_id as string));
  const savedPostIds = new Set((savedRows ?? []).map((save) => save.content_id as string));
  const repostedPostIds = new Set(repostRows.filter((repost) => repost.user_id === user.id).map((repost) => repost.post_id as string));
  const commentLikes = commentLikesResult.error ? [] : (commentLikesResult.data ?? []);
  const commentPins = commentPinsResult.error ? [] : (commentPinsResult.data ?? []);
  const pinsByComment = new Map(commentPins.map((pin) => [String(pin.comment_id), String(pin.pinned_at)]));
  const feedbackRows = feedbackResult.error ? [] : (feedbackResult.data ?? []);
  const feedbackByPost = new Map(feedbackRows.map((row) => [String(row.post_id), row.signal as "interested" | "not_interested"]));
  const interestedAuthors = new Set(feedbackRows.filter((row) => row.signal === "interested").map((row) => String(row.author_id)));
  const interestedCategories = new Set(feedbackRows.filter((row) => row.signal === "interested").map((row) => String(row.category)));
  const dislikedAuthors = new Set(feedbackRows.filter((row) => row.signal === "not_interested").map((row) => String(row.author_id)));
  const dislikedCategories = new Set(feedbackRows.filter((row) => row.signal === "not_interested").map((row) => String(row.category)));
  const reportedPostIds = new Set((reportsResult.error ? [] : reportsResult.data ?? []).map((row) => String(row.post_id)));
  const followedAuthorIds = new Set((followsResult.error ? [] : followsResult.data ?? []).map((row) => String(row.following_id)));
  const friendIds = new Set((friendsResult.error ? [] : friendsResult.data ?? []).map((row) => String(row.requester_id) === user.id ? String(row.recipient_id) : String(row.requester_id)));

  const remotePosts: CommunityPost[] = await Promise.all(postRows.map(async (post) => {
    const authorProfile = profiles.get(post.user_id as string);
    const authorName = authorProfile?.full_name?.trim() || (post.user_id === user.id ? user.user_metadata?.full_name : undefined) || "Peefit Member";
    const category = fromDbCategory(post.category as string | null);
    const { title, body } = splitPostContent((post.content as string | null) ?? "");
    const postComments = (commentRows ?? [])
      .filter((comment) => comment.post_id === post.id)
      .map((comment) => {
        const commentAuthor = profiles.get(comment.user_id as string);

        return {
          id: comment.id as string,
          userId: comment.user_id as string,
          authorName: commentAuthor?.full_name ?? "Peefit Member",
          authorHandle: commentAuthor?.handle ?? undefined,
          avatarUrl: commentAuthor?.avatar_url ?? undefined,
          text: (comment.content as string | null) ?? "",
          createdAt: (comment.created_at as string | null) ?? new Date().toISOString(),
          parentCommentId: (comment as { parent_comment_id?: string | null }).parent_comment_id ?? undefined,
          likes: commentLikes.filter((like) => like.comment_id === comment.id).length,
          liked: commentLikes.some((like) => like.comment_id === comment.id && like.user_id === user.id)
          ,pinned: pinsByComment.has(String(comment.id)),
          pinnedAt: pinsByComment.get(String(comment.id))
        };
      });

    const references = (Array.isArray(post.media_urls) ? post.media_urls : []).filter((value): value is string => typeof value === "string");
    const mediaItems = await resolvePostMedia(references, resolveMediaReference);
    const mediaReference = references[0];
    const resolvedMedia = { imageUrl: mediaItems[0]?.uri || undefined, imageStoragePath: mediaItems[0]?.storagePath };

    return {
      id: post.id as string,
      userId: post.user_id as string,
      authorName,
      authorHandle: authorProfile?.handle ?? undefined,
      authorInitials: buildInitials(authorName),
      category,
      categories: [category],
      title,
      body,
      createdAt: (post.created_at as string | null) ?? new Date().toISOString(),
      likes: engagement.get(String(post.id))?.likes ?? 0,
      comments: postComments,
      saved: savedPostIds.has(post.id as string),
      liked: engagement.get(String(post.id))?.liked ?? false,
      reposted: repostedPostIds.has(post.id as string),
      accentColor: getCategoryAccent(category),
      avatarUrl: authorProfile?.avatar_url ?? undefined,
      imageUrl: resolvedMedia.imageUrl,
      imageStoragePath: resolvedMedia.imageStoragePath,
      mediaItems,
      mediaType: post.post_type === "video" || /\.(mp4|mov|m4v)(?:\?|$)/i.test(mediaReference ?? "") ? "video" : resolvedMedia.imageUrl ? "image" : undefined,
      audience: { scope: (post.audience_scope as AudienceSelection["scope"]) ?? "everyone", excludedFriendIds: Array.isArray(post.audience_exclusions) ? post.audience_exclusions as string[] : undefined, allowedFriendIds: Array.isArray(post.audience_allowlist) ? post.audience_allowlist as string[] : undefined },
      isPremium: Boolean(post.is_premium)
      ,location: isSharedLocation(post.location) ? post.location : undefined,
      followingAuthor: followedAuthorIds.has(String(post.user_id)),
      feedback: feedbackByPost.get(String(post.id)),
      visibilitySource: followedAuthorIds.has(String(post.user_id)) ? "following" : friendIds.has(String(post.user_id)) ? "friend" : interestedCategories.has(String(post.category)) ? "category" : interestedAuthors.has(String(post.user_id)) ? "author_interest" : "community"
    } satisfies CommunityPost;
  }));

  const postById = new Map(remotePosts.map((post) => [post.id, post]));
  if (targetIds) return remotePosts;
  const repostFeedItems = repostRows.flatMap((repost) => {
    const original = postById.get(repost.post_id as string);
    const reposter = profiles.get(repost.user_id as string) ?? (repost.user_id === user.id ? { full_name: user.user_metadata?.full_name ?? "You", handle: undefined } : undefined);
    if (!original || !reposter) return [];
    return [{
      ...original,
      feedKey: `repost:${String(repost.id)}`,
      repostId: String(repost.id),
      reposted: repostedPostIds.has(original.id),
      repostedById: String(repost.user_id),
      repostedByName: reposter.full_name ?? "Peefit Member",
      repostedByHandle: reposter.handle ?? undefined,
      repostedAt: String(repost.created_at)
    } satisfies CommunityPost];
  });
  return [...remotePosts, ...repostFeedItems]
    .filter((post) => feedbackByPost.get(post.id) !== "not_interested" && !reportedPostIds.has(post.id))
    .sort((a, b) => {
      const score = (post: CommunityPost) => (post.feedback === "interested" ? 8 : 0) + (interestedAuthors.has(post.userId ?? "") ? 4 : 0) + (interestedCategories.has(post.category.toLowerCase()) ? 2 : 0) - (dislikedAuthors.has(post.userId ?? "") ? 4 : 0) - (dislikedCategories.has(post.category.toLowerCase()) ? 2 : 0);
      return score(b) - score(a) || Date.parse(b.repostedAt ?? b.createdAt) - Date.parse(a.repostedAt ?? a.createdAt);
    });
}

async function loadPublicProfiles(ids: string[]) {
  if (!supabase || !ids.length) return [] as Array<{ id: string; full_name: string | null; avatar_url: string | null; handle?: string | null; bio?: string | null }>;
  const client = supabase;
  const results = await Promise.all(ids.map((profileId) => client.rpc("get_public_profile", { profile_id: profileId })));
  const failed = results.find(result => result.error);
  if (failed?.error) throw failed.error;
  const projectionRows = results.flatMap((result) => Array.isArray(result.data) ? result.data as Array<{ id: string; full_name: string | null; avatar_url: string | null; handle?: string | null; bio?: string | null }> : []);
  return projectionRows;
}

async function getCurrentSupabaseUser() {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(requestErrorMessage(error, "Your account could not be verified. Please retry."));
  return data.user ?? null;
}

async function refreshRemotePostCounts(postId: string) {
  if (!supabase) {
    return;
  }

  const [{ count: likesCount }, { count: commentsCount }] = await Promise.all([
    supabase.from("community_likes").select("id", { count: "exact", head: true }).eq("post_id", postId),
    supabase.from("community_comments").select("id", { count: "exact", head: true }).eq("post_id", postId)
  ]);

  await supabase
    .from("community_posts")
    .update({
      likes_count: likesCount ?? 0,
      comments_count: commentsCount ?? 0,
      updated_at: new Date().toISOString()
    })
    .eq("id", postId);
}

function splitPostContent(content: string) {
  const normalized = content.trim();
  if (normalized.startsWith("__peefit_body_v2__\n")) return { title: "", body: normalized.slice("__peefit_body_v2__\n".length).trim() };
  const [legacyTitle, ...legacyBody] = normalized.split(/\n+/).map((part) => part.trim()).filter(Boolean);
  return { title: "", body: legacyBody.join("\n") || legacyTitle || "" };
}

function toDbCategory(category: Exclude<CommunityCategory, "All">) {
  return category.toLowerCase();
}

function fromDbCategory(category: string | null): Exclude<CommunityCategory, "All"> {
  switch (category) {
    case "recipes":
      return "Recipes";
    case "workouts":
      return "Workouts";
    case "nutrition":
      return "Nutrition";
    case "motivation":
      return "Motivation";
    case "general":
      return "General";
    default:
      return "Motivation";
  }
}

function normalizePostCategories(categories: Array<Exclude<CommunityCategory, "All">>) {
  const uniqueCategories = categories.filter((category, index, source) => source.indexOf(category) === index);
  return uniqueCategories.length ? uniqueCategories : ["Motivation" as const];
}

function toDbPostType(category: Exclude<CommunityCategory, "All">) {
  switch (category) {
    case "Recipes":
      return "recipe";
    case "Workouts":
      return "workout_update";
    case "Nutrition":
      return "nutrition_tip";
    case "Motivation":
      return "motivation";
    case "General":
      return "general";
  }
}

function getFirstMediaReference(value: unknown) {
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }

  return undefined;
}

async function resolveMediaReference(reference: string | undefined) {
  if (!reference?.startsWith("storage://")) {
    return { imageUrl: reference };
  }

  const separatorIndex = reference.indexOf("/", "storage://".length);
  const bucket = separatorIndex === -1 ? "" : reference.slice("storage://".length, separatorIndex);
  const objectPath = separatorIndex === -1 ? "" : reference.slice(separatorIndex + 1);
  if (!supabase || bucket !== communityMediaBucket || !objectPath) {
    return { imageStoragePath: objectPath || undefined };
  }

  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(objectPath, 24 * 60 * 60);
  const imageUrl = !error && data?.signedUrl ? data.signedUrl : await getCommunityMediaSignedUrl(objectPath).catch(() => undefined);
  return {
    imageUrl,
    imageStoragePath: objectPath
  };
}

export async function getCommunityMediaSignedUrl(objectPath: string) {
  if (!supabase || !objectPath) throw new Error("Story media is unavailable.");
  const { data, error } = await supabase.functions.invoke<{ signedUrl?: string; error?: string }>("community-media-sign", { body: { objectPath } });
  if (error || !data?.signedUrl) throw new Error(data?.error || "Story media could not be opened.");
  return data.signedUrl;
}

function isLocalOnlyPostId(postId: string) {
  return postId.startsWith("local-") || postId.startsWith("repost-") || mockCommunityPosts.some((post) => post.id === postId);
}

async function uploadCommunityImages(imageUris: string[], userId: string, mediaType?: "image" | "video", mediaTypes?: Array<"image" | "video">, onProgress?: (completed: number, total: number) => void,onPreparationProgress?:(progress:number)=>void,preparationSignal?:AbortSignal, attemptId?:string): Promise<Array<{ reference: string; objectPath?: string }>> {
  const types = postMediaTypes(imageUris, mediaTypes, mediaType);
  const client = supabase;
  if (!client || !imageUris.length) return imageUris.map(reference => ({ reference }));
  const preparedUris=[...imageUris],temporary:string[]=[];
  let stage="prepare";
  try {
    const videoIndices=imageUris.map((uri,index)=>types[index]==="video"&&!/^https?:\/\//.test(uri)?index:-1).filter(index=>index>=0);
    for(const [position,index] of videoIndices.entries()){
      onPreparationProgress?.(position/videoIndices.length);
      const prepared=await preparePostVideo(imageUris[index],{signal:preparationSignal,onProgress:progress=>onPreparationProgress?.((position+progress)/videoIndices.length)});
      preparedUris[index]=prepared.uri;if(prepared.temporary)temporary.push(prepared.uri);
      onPreparationProgress?.((position+1)/videoIndices.length);
    }
    stage="validate";
    // Validate the complete prepared selection before allocating any remote upload.
    for (const uri of preparedUris) {
      if(preparationSignal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
      if (!/^https?:\/\//.test(uri)) await validateCommunityFile(uri);
    }
    if(preparationSignal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
    stage="upload";
    const fractions=preparedUris.map(()=>0);
    const reportProgress=()=>onProgress?.(fractions.reduce((sum,value)=>sum+value,0),preparedUris.length);
    return await uploadPostMediaBatch<{ reference: string; objectPath?: string }>(preparedUris, async (uri, index) => {
      if (!uri) throw new Error("The selected file is unavailable. Choose it again.");
      if (uri.startsWith("http://") || uri.startsWith("https://")){fractions[index]=1;return { reference: uri };}
      const extension = getFileExtension(uri, types[index]);
      const contentType = getImageContentType(extension);
      const filePath = `${userId}/${attemptId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}-${index}.${extension}`;
      const exists = attemptId ? await client.storage.from(communityMediaBucket).exists(filePath) : {data:false,error:null};
      if(exists.error && ![400,404].includes(Number((exists.error as {status?:number}).status)))throw exists.error;
      if(!exists.data)await uploadCommunityFile(uri, filePath, contentType,progress=>{fractions[index]=Math.max(fractions[index],progress);reportProgress();},communityMediaBucket,preparationSignal);fractions[index]=1;
      return { reference: `storage://${communityMediaBucket}/${filePath}`, objectPath: filePath };
    }, async uploads => {
      const paths = uploads.map(upload => upload.objectPath).filter((path): path is string => Boolean(path));
      if (!attemptId && paths.length) await client.storage.from(communityMediaBucket).remove(paths);
    }, reportProgress);
  } catch (error) { throw Object.assign(new Error(requestErrorMessage(error, "Your media could not be uploaded. Please try posting again.")),{code:(error as {code?:string})?.code,stage}); }
  finally{await Promise.all(temporary.map(uri=>FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined)));}
}

function getFileExtension(uri: string, mediaType?: "image" | "video") {
  const cleanUri = uri.split("?")[0] ?? uri;
  const extension = cleanUri.split(".").pop()?.toLowerCase();

  if (extension === "png" || extension === "webp" || extension === "heic" || extension === "heif" || extension === "mp4" || extension === "mov" || extension === "m4v") {
    return extension;
  }

  return mediaType === "video" ? "mp4" : "jpg";
}

function getImageContentType(extension: string) {
  switch (extension) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "heic":
    case "heif":
      return "image/heic";
    case "mp4":
    case "m4v":
      return "video/mp4";
    case "mov":
      return "video/quicktime";
    default:
      return "image/jpeg";
  }
}

function getCategoryAccent(category: Exclude<CommunityCategory, "All">) {
  switch (category) {
    case "Nutrition":
      return "#10b981";
    case "Recipes":
      return "#47d6ff";
    case "Workouts":
      return "#8b5cf6";
    case "Motivation":
      return "#ff7a90";
    case "General":
      return "#cebdff";
  }
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
