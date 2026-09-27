import AsyncStorage from "@react-native-async-storage/async-storage";

const pendingProfileKey = "peefit:pending-profile-link:v1";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function buildProfileUrl(userId: string) {
  if (!isValidProfileId(userId)) throw new Error("A valid Peefit profile ID is required.");
  return `https://peefit.com/profile/${userId}`;
}

export function parseProfileLink(value: string) {
  const input = value.trim();
  if (!input) return null;
  try {
    const url = new URL(input);
    const protocol = url.protocol.toLowerCase();
    const host = url.hostname.toLowerCase();
    const allowedHttps = protocol === "https:" && (host === "peefit.com" || host === "www.peefit.com");
    const allowedScheme = protocol === "peefit:" && (host === "profile" || host === "");
    if (!allowedHttps && !allowedScheme) return null;
    const segments = url.pathname.split("/").filter(Boolean);
    const userId = allowedHttps ? (segments[0] === "profile" && segments.length === 2 ? segments[1] : undefined) : (host === "profile" ? segments[0] : segments[0] === "profile" ? segments[1] : undefined);
    return userId && isValidProfileId(userId) ? userId : null;
  } catch {
    return null;
  }
}

export function isValidProfileId(value?: string | null): value is string {
  return Boolean(value && uuidPattern.test(value));
}

export async function savePendingProfileId(userId: string) {
  if (isValidProfileId(userId)) await AsyncStorage.setItem(pendingProfileKey, userId);
}

export async function consumePendingProfileId() {
  const userId = await AsyncStorage.getItem(pendingProfileKey);
  await AsyncStorage.removeItem(pendingProfileKey);
  return isValidProfileId(userId) ? userId : null;
}
