import {resolveChannelPhoto} from "./ChannelPhotoService";
import { channelClient } from "./ChannelEngagementService";
export type DirectoryChannel = {
  id: string;
  title: string;
  handle: string;
  description: string;
  category: string;
  avatar?: string;
  visibility: "open" | "approval" | "private";
  requiresApproval: boolean;
  created_at: string;
  members: number;
  status: "owner" | "moderator" | "joined" | "pending" | "available";
};
export type DirectoryCursor = Pick<DirectoryChannel, "created_at" | "id">;
export async function loadChannelDirectory(
  account: string,
  mode: "mine" | "discover",
  search = "",
  category = "",
  cursor?: DirectoryCursor,
) {
  const client = await channelClient(account);
  const { data, error } = await client.rpc("channel_directory", {
    mode,
    search: search.trim(),
    category_filter: category,
    before_time: cursor?.created_at ?? null,
    before_id: cursor?.id ?? null,
  });
  if (error) throw error;
  await channelClient(account);
  const rows: DirectoryChannel[] = data.items;
  const items = await Promise.all(rows.slice(0,30).map(async row=>({...row,avatar:await resolveChannelPhoto(row.avatar).catch(()=>"")})));
  return {
    items,
    categories: data.categories as string[],
    next: rows.length > 30 ? items[items.length - 1] : undefined,
  };
}
