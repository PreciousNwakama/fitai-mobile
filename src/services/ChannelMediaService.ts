import { supabase } from "../lib/supabase";

export async function refreshChannelMedia(path: string) {
  if (!supabase) throw new Error("Media unavailable");
  const {data,error}=await supabase.storage.from("channel-media").createSignedUrl(path,600);
  if(error||!data?.signedUrl)throw error??new Error("Media unavailable");
  return data.signedUrl;
}
