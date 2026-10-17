import {resolveChannelPhoto} from "./ChannelPhotoService";
import { channelClient } from "./ChannelEngagementService";
import { supabase } from "../lib/supabase";

export type ChannelInformation = {
  avatarImage?:string;
  id: string;
  title: string;
  handle: string;
  description: string;
  category: string;
  visibility: "open" | "approval" | "private";
  requiresApproval: boolean;
  commentsEnabled: boolean;
  reactionsEnabled: boolean;
};
export type ChannelDashboard = {
  channel: ChannelInformation;
  isOwner: boolean;
  members: number;
  posts: number;
  pending: number;
  likes30: number;
  comments30: number;
};
export type ManagedMember = {
  userId: string;
  name: string;
  handle: string;
  avatar?: string;
  role: "owner" | "moderator" | "member";
  rank: number;
  sortName: string;
};
export type ManagedRequest = {
  id: string;
  userId: string;
  name: string;
  avatar?: string;
  reason: string;
  created_at: string;
};
export type MemberCursor = Pick<ManagedMember, "rank" | "sortName" | "userId">;
export type RequestCursor = Pick<ManagedRequest, "created_at" | "id">;
const listeners = new Set<{
  account: string;
  target?: string;
  notify: () => void;
}>();
let sequence = 0;
function changed(account: string, target: string) {
  for (const listener of listeners)
    if (
      listener.account === account &&
      (!listener.target || listener.target === target)
    )
      listener.notify();
}
async function call<T>(
  account: string,
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  const client = await channelClient(account);
  const { data, error } = await client.rpc(name, args);
  if (error) throw error;
  await channelClient(account);
  return data as T;
}
export async function loadChannelDashboard(account: string, target: string) {
  const data=await call<ChannelDashboard>(account, "channel_dashboard", { target });
  data.channel.avatarImage=await resolveChannelPhoto(data.channel.avatarImage).catch(()=>"");
  return data;
}
export async function updateChannelInformation(
  account: string,
  target: string,
  changes: Omit<ChannelInformation, "id">,
) {
  const {avatarImage,...metadata}=changes;
  await call(account, "update_channel_information", { target, changes:metadata });
  changed(account, target);
}
export async function reviewChannelRequest(
  account: string,
  target: string,
  id: string,
  approve: boolean,
) {
  const result = await call<string>(account, "review_channel_request", {
    target,
    request_id: id,
    approve,
  });
  changed(account, target);
  return result;
}
export async function setChannelModerator(
  account: string,
  target: string,
  memberId: string,
  enabled: boolean,
) {
  await call(account, "set_channel_moderator", {
    target,
    member_id: memberId,
    enabled,
  });
  changed(account, target);
}
export async function loadChannelMembers(
  account: string,
  target: string,
  search = "",
  cursor?: MemberCursor,
) {
  const rows = await call<ManagedMember[]>(account, "channel_member_page", {
    target,
    search: search.trim(),
    after_rank: cursor?.rank ?? null,
    after_name: cursor?.sortName ?? null,
    after_id: cursor?.userId ?? null,
  });
  const items = rows.slice(0, 30);
  return {
    items,
    next: rows.length > 30 ? items[items.length - 1] : undefined,
  };
}
export async function loadChannelRequests(
  account: string,
  target: string,
  cursor?: RequestCursor,
) {
  const rows = await call<ManagedRequest[]>(account, "channel_request_page", {
    target,
    after_time: cursor?.created_at ?? null,
    after_id: cursor?.id ?? null,
  });
  const items = rows.slice(0, 30);
  return {
    items,
    next: rows.length > 30 ? items[items.length - 1] : undefined,
  };
}
/** Coalesce server events and local mutations; fetching never emits another event. */
export function subscribeChannelManagement(
  account: string,
  target: string | undefined,
  onChange: () => void,
) {
  let active = true,
    timer: ReturnType<typeof setTimeout> | undefined;
  const notify = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      if (active) onChange();
    }, 100);
  };
  const listener = { account, target, notify };
  listeners.add(listener);
  const channel = supabase?.channel(`channel-management-${++sequence}`);
  for (const table of ["channels", "channel_posts", "channel_join_requests"]) {
    channel?.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table,
        ...(target
          ? {
              filter: `${table === "channels" ? "id" : "channel_id"}=eq.${target}`,
            }
          : {}),
      },
      notify,
    );
  }
  channel?.subscribe();
  return () => {
    active = false;
    if (timer) clearTimeout(timer);
    listeners.delete(listener);
    if (channel) void supabase?.removeChannel(channel);
  };
}
