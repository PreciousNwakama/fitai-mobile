import { chatT, chatLocationLabel } from "../utils/chatLocalization";
import { Alert, Linking, Platform } from "react-native";

import { gymFinderMapService, type LocationSuggestion, type MapCoordinate } from "./GymFinderMapService";

export type SharedLocation = MapCoordinate & {
  label?: string;
  address?: string;
  precision?: "precise" | "approximate" | "searched" | "dropped";
};

export const locationSharingService = {
  async current(): Promise<SharedLocation | null> {
    const permission = await gymFinderMapService.requestLocationPermission();
    if (!permission.granted) return null;
    const coordinate = await gymFinderMapService.getCurrentLocation(true);
    return coordinate ? { ...coordinate, label: chatT("currentLocation"), precision: "precise" } : null;
  },

  search(query: string, origin?: MapCoordinate): Promise<LocationSuggestion[]> {
    return gymFinderMapService.getLocationSuggestions(query, origin);
  },

  async openDirections(location: SharedLocation, provider: "apple" | "google" | "waze" | "system" = "system") {
    const destination = `${location.latitude},${location.longitude}`;
    const label = encodeURIComponent(chatLocationLabel(location));
    const url = provider === "apple" ? `https://maps.apple.com/?daddr=${destination}&q=${label}`
      : provider === "google" ? (Platform.OS === "ios" ? `comgooglemaps://?daddr=${destination}&directionsmode=driving` : `google.navigation:q=${destination}&mode=d`)
      : provider === "waze" ? `waze://?ll=${destination}&navigate=yes`
      : Platform.OS === "ios" ? `https://maps.apple.com/?daddr=${destination}&q=${label}` : `geo:${destination}?q=${destination}(${label})`;
    await Linking.openURL(url);
  },

  async chooseNavigation(location: SharedLocation) {
    const candidates: Array<{ label: string; provider: "apple" | "google" | "waze" | "system"; probe?: string }> = Platform.OS === "ios"
      ? [{ label: "Apple Maps", provider: "apple" }, { label: "Google Maps", provider: "google", probe: "comgooglemaps://" }, { label: "Waze", provider: "waze", probe: "waze://" }]
      : [{ label: "Google Maps", provider: "google", probe: "google.navigation:q=0,0" }, { label: "Waze", provider: "waze", probe: "waze://" }, { label: chatT("anotherMap"), provider: "system" }];
    const supported = await Promise.all(candidates.map(async (candidate) => !candidate.probe || Linking.canOpenURL(candidate.probe).catch(() => false)));
    const options = candidates.filter((_, index) => supported[index]);
    Alert.alert(chatT("openDirections"), chatLocationLabel(location), [
      ...options.map((option) => ({ text: option.label, onPress: () => void locationSharingService.openDirections(location, option.provider) })),
      { text: chatT("cancel"), style: "cancel" as const }
    ]);
  }
};

export function isSharedLocation(value: unknown): value is SharedLocation {
  if (!value || typeof value !== "object") return false;
  const location = value as Record<string, unknown>;
  return typeof location.latitude === "number" && Number.isFinite(location.latitude)
    && typeof location.longitude === "number" && Number.isFinite(location.longitude)
    && location.latitude >= -90 && location.latitude <= 90
    && location.longitude >= -180 && location.longitude <= 180;
}
