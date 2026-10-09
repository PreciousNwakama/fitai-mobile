import i18n from "../i18n";
import { chatT } from "./chatLocalization";

export function interestCategoryLabel(category: string): string {
  const key = category.toLowerCase();
  return key === "general" ? chatT("interestGeneral") : i18n.t(`community.${key}`);
}

export function feedExplanation(post: { author: string; category: string; feedback?: string; visibilitySource?: string; repostedByName?: string }, activeFilter: string): string {
  if (activeFilter !== "General") return chatT("feedWhyFilter", { category: interestCategoryLabel(activeFilter) });
  if (post.visibilitySource === "repost") return chatT("feedWhyRepost", { author: post.repostedByName ?? post.author });
  if (post.feedback === "interested") return chatT("feedWhyInterested");
  if (post.visibilitySource === "following") return chatT("feedWhyFollow", { author: post.author });
  if (post.visibilitySource === "friend") return chatT("feedWhyFriend", { author: post.author });
  if (post.visibilitySource === "category") return chatT("feedWhyCategory", { category: interestCategoryLabel(post.category) });
  if (post.visibilitySource === "author_interest") return chatT("feedWhyAuthor", { author: post.author });
  return chatT("feedWhyCommunity");
}
