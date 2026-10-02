import { supabase } from "../lib/supabase";

export type PostFeedbackSignal = "interested" | "not_interested";
export type PostReportReason = "spam" | "nudity" | "hate" | "bullying" | "scam" | "violence" | "false_information" | "other";

export async function setPostFeedback(userId: string, postId: string, signal: PostFeedbackSignal) {
  if (!supabase) return;
  const { error } = await supabase.from("community_post_feedback").upsert({ user_id: userId, post_id: postId, author_id: userId, category: "general", signal }, { onConflict: "user_id,post_id" });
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
