import { supabase } from "../lib/supabase";

export type PostFeedbackSignal = "interested" | "not_interested";
export type PostReportReason = "spam" | "nudity" | "hate" | "bullying" | "scam" | "violence" | "false_information" | "other";

export const interestCategories = ["general", "recipes", "workouts", "nutrition", "motivation"] as const;
export type InterestCategory = typeof interestCategories[number];

async function feedbackClient(userId: string) {
  if (!supabase) throw new Error("Feedback is unavailable.");
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== userId) throw new Error("Sign in to manage your interests.");
  return supabase;
}

export async function loadCategoryInterests(userId: string): Promise<InterestCategory[]> {
  const client = await feedbackClient(userId);
  const { data, error } = await client.from("community_post_feedback").select("category").eq("user_id", userId).eq("signal", "interested");
  if (error) throw error;
  const saved = new Set((data ?? []).map(row => String(row.category)));
  return interestCategories.filter(category => saved.has(category));
}

export async function removeCategoryInterest(userId: string, category: InterestCategory) {
  if (!interestCategories.includes(category)) throw new Error("Invalid interest category.");
  const client = await feedbackClient(userId);
  const { error } = await client.from("community_post_feedback").delete().eq("user_id", userId).eq("category", category).eq("signal", "interested");
  if (error) throw error;
}

export async function setPostFeedback(userId: string, postId: string, signal: PostFeedbackSignal) {
  const client = await feedbackClient(userId);
  const { data: post, error: postError } = await client.from("community_posts").select("user_id,category").eq("id", postId).single();
  if (postError || !post) throw postError ?? new Error("Post is unavailable.");
  // The deployed trigger independently verifies visibility and derives these fields.
  const { error } = await client.from("community_post_feedback").upsert({ user_id: userId, post_id: postId, author_id: post.user_id, category: post.category ?? "general", signal }, { onConflict: "user_id,post_id" });
  if (error) throw error;
}

export async function clearPostFeedback(userId: string, postId: string) {
  if (!supabase) return;
  const { error } = await supabase.from("community_post_feedback").delete().eq("user_id", userId).eq("post_id", postId);
  if (error) throw error;
}

export async function reportCommunityPost(userId: string, postId: string, reason: PostReportReason) {
  if (!supabase) return;
  const { error } = await supabase.from("community_post_reports").insert({ reporter_id: userId, post_id: postId, reason });
  if (error?.code === "23505") throw new Error("This post has already been reported.");
  if (error) throw error;
}
