import AsyncStorage from "@react-native-async-storage/async-storage";

export type ProfileVisibility = "public" | "friends" | "private";
export type AudienceScope = "everyone" | "friends" | "friends_except" | "specific_friends" | "only_me";
export type AudienceSelection = {
  scope: AudienceScope;
  excludedFriendIds?: string[];
  allowedFriendIds?: string[];
};
export type PrivacySettings = {
  profileVisibility: ProfileVisibility;
  defaultPostAudience: AudienceSelection;
  defaultStoryAudience: AudienceSelection;
};

export const defaultPrivacySettings: PrivacySettings = {
  profileVisibility: "friends",
  defaultPostAudience: { scope: "friends" },
  defaultStoryAudience: { scope: "friends" }
};

export const mockFriends = [
  { id: "sarah-fit", name: "Sarah Miller", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80" },
  { id: "noah-steps", name: "Noah James", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80" },
  { id: "elena-flow", name: "Elena Rodriguez", avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&q=80" },
  { id: "marcus-vane", name: "Marcus Vane", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80" }
];

const storageKey = "fitai.privacy.settings.v1";
function getStorageKey(userId?: string) { return userId ? storageKey + "." + userId : storageKey; }
export async function loadPrivacySettings(userId?: string): Promise<PrivacySettings> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey(userId));
    if (!raw) return defaultPrivacySettings;
    const parsed = JSON.parse(raw) as Partial<PrivacySettings>;
    return {
      ...defaultPrivacySettings,
      ...parsed,
      defaultPostAudience: parsed.defaultPostAudience ?? defaultPrivacySettings.defaultPostAudience,
      defaultStoryAudience: parsed.defaultStoryAudience ?? defaultPrivacySettings.defaultStoryAudience
    };
  } catch { return defaultPrivacySettings; }
}
export async function savePrivacySettings(settings: PrivacySettings, userId?: string) {
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(settings));
}

export const audienceLabels: Record<AudienceScope, string> = {
  everyone: "Everyone", friends: "Friends", friends_except: "Friends except...", specific_friends: "Specific friends", only_me: "Only me"
};
export const profileVisibilityLabels: Record<ProfileVisibility, string> = { public: "Everyone", friends: "Friends", private: "Only me" };
export function audienceLabel(selection: AudienceSelection) {
  const base = audienceLabels[selection.scope];
  const count = selection.scope === "friends_except" ? selection.excludedFriendIds?.length : selection.allowedFriendIds?.length;
  return count ? `${base} (${count})` : base;
}
