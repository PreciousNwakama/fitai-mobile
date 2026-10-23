import {supabase} from "../lib/supabase";
export type PeopleResult = {id:string; name:string; handle?:string; avatarUrl?:string};
export const normalizePeopleQuery = (value:string) => value.trim().replace(/^@/, "").trim();
export async function searchPeople(term:string, offset=0, signal?:AbortSignal):Promise<PeopleResult[]> {
  if(!supabase) throw new Error("PEOPLE_UNAVAILABLE");
  const query=supabase.rpc("search_peefit_people", {search_term:normalizePeopleQuery(term),page_offset:offset});
  const {data,error}=await (signal?query.abortSignal(signal):query);
  if(error) throw new Error("PEOPLE_SEARCH_FAILED");
  return (data??[]).map((row:{id:string;full_name:string|null;handle:string|null;avatar_url:string|null})=>({id:row.id,name:row.full_name??"",handle:row.handle??undefined,avatarUrl:row.avatar_url??undefined}));
}
