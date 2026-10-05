import { supabase } from "../lib/supabase";

export async function resolveVoiceMediaSource(uri: string) {
  if (uri.startsWith("file://")) return uri;
  if (!supabase) throw new Error("Messaging unavailable");
  const base = supabase.storage.from("message_media").getPublicUrl("").data.publicUrl.replace("/object/public/", "/object/sign/");
  if (!uri.startsWith(base)) throw new Error("Invalid voice media source");
  const path = decodeURIComponent(uri.slice(base.length).split("?")[0]);
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.m4a$/i.test(path)) throw new Error("Invalid voice media path");
  const {data,error}=await supabase.storage.from("message_media").createSignedUrl(path,3600);
  if(error||!data?.signedUrl)throw error??new Error("Voice media unavailable");
  return data.signedUrl;
}
