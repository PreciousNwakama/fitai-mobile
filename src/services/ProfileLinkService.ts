import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "../lib/supabase";

const pendingProfileKey = "peefit:pending-profile-link:v1";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const handlePattern = /^[a-z0-9][a-z0-9._]{1,39}$/i;

export function buildProfileUrl(profileLocator: string) {
  const locator = normalizeProfileLocator(profileLocator);
  if (!isValidProfileLocator(locator)) throw new Error("A valid Peefit profile is required.");
  return `https://peefit.com/profile/${encodeURIComponent(locator)}`;
}

export function parseProfileLink(value: string) {
  const input = value.trim();
  if (!input) return null;
  try {
    const url = new URL(input);
    if(url.username || url.password || url.port || url.search || url.hash) return null;
    const protocol = url.protocol.toLowerCase();
    const host = url.hostname.toLowerCase();
    const allowedHttps = protocol === "https:" && (host === "peefit.com" || host === "www.peefit.com");
    const allowedScheme = protocol === "peefit:" && (host === "profile" || host === "");
    if (!allowedHttps && !allowedScheme) return null;
    const segments = url.pathname.split("/").filter(Boolean);
    const rawLocator = allowedHttps ? (segments[0] === "profile" && segments.length === 2 ? segments[1] : undefined) : (host === "profile" && segments.length === 1 ? segments[0] : host === "" && segments[0] === "profile" && segments.length === 2 ? segments[1] : undefined);
    const locator = rawLocator ? normalizeProfileLocator(decodeURIComponent(rawLocator)) : "";
    return isValidProfileLocator(locator) ? locator : null;
  } catch {
    return null;
  }
}

export function isValidProfileId(value?: string | null): value is string {
  return Boolean(value && uuidPattern.test(value));
}

export function isValidProfileLocator(value?: string | null): value is string {
  return Boolean(value && (isValidProfileId(value) || handlePattern.test(normalizeProfileLocator(value))));
}

export async function resolveProfileLocator(value: string) {
  const locator = normalizeProfileLocator(value);
  if (isValidProfileId(locator)) return locator;
  if (!supabase || !isValidProfileLocator(locator)) return null;
  const { data, error } = await supabase.rpc("resolve_profile_handle", { profile_handle: locator });
  if(error) throw new Error("PROFILE_RESOLVE_FAILED");
  return isValidProfileId(data) ? data : null;
}

export async function savePendingProfileId(userId: string) {
  if (isValidProfileId(userId)) await AsyncStorage.setItem(pendingProfileKey, userId);
}

export async function consumePendingProfileId() {
  const userId = await AsyncStorage.getItem(pendingProfileKey);
  await AsyncStorage.removeItem(pendingProfileKey);
  return isValidProfileId(userId) ? userId : null;
}

function normalizeProfileLocator(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}
