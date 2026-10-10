import { supabase } from "../lib/supabase";
export type BroadcastList = { id: string; title: string; recipients: string[] };
export type ChatGroupMember = { id: string; name: string; handle?: string; avatarUrl?: string; alias?: string; role: string };
export type ChatGroup = { title: string; members: ChatGroupMember[] };
export async function loadChatGroup(id: string): Promise<ChatGroup | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_chat_group", { target: id });
  if (error) throw error;
  return data as ChatGroup | null;
}
export async function createChatGroup(title: string, members: string[], id: string) {
  if (!supabase) throw new Error("Messaging unavailable");
  const { data, error } = await supabase.rpc("create_chat_group", { group_title: title, member_ids: members, request_id: id });
  if (error) throw error;
  return String(data);
}
export async function loadBroadcastLists(): Promise<BroadcastList[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("chat_broadcast_lists").select("id,title,chat_broadcast_recipients(user_id)").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(list => ({ id: list.id, title: list.title, recipients: list.chat_broadcast_recipients.map(recipient => recipient.user_id) }));
}
export async function createBroadcast(title: string, recipients: string[], id: string) {
  if (!supabase) throw new Error("Messaging unavailable");
  const { data, error } = await supabase.rpc("create_chat_broadcast", { list_title: title, recipient_ids: recipients, request_id: id });
  if (error) throw error;
  return String(data);
}
export async function sendBroadcast(id: string, message: string, batchId: string) {
  if (!supabase) throw new Error("Messaging unavailable");
  const { data, error } = await supabase.rpc("send_chat_broadcast", { target_list: id, body: message, batch: batchId });
  if (error) throw error;
  return Number(data);
}
