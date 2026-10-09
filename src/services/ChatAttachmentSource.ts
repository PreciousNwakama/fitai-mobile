import { supabase } from "../lib/supabase";
export async function resolveChatAttachment(uri: string) {
  if (!supabase || !uri.startsWith("https://")) return uri;
  const base = supabase.storage.from("message_media").getPublicUrl("").data.publicUrl.replace("/object/public/", "/object/sign/");
  if (!uri.startsWith(base)) return uri;
  const path = decodeURIComponent(uri.slice(base.length).split("?")[0]);
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}(?:_[0-9])?\.(jpg|png|mp4|mov|m4a)$/i.test(path)) throw new Error("Invalid attachment path");
  const { data, error } = await supabase.storage.from("message_media").createSignedUrl(path,3600);
  if (error || !data?.signedUrl) throw error ?? new Error("Attachment unavailable");
  return data.signedUrl;
}
