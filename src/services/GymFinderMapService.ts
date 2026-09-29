import * as Location from "expo-location";

import { getGymLocationsWithStatus, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import { supabase } from "../lib/supabase";

export type MapCoordinate = { latitude: number; longitude: number };
export type TravelMode = "WALK" | "DRIVE" | "BICYCLE" | "TRANSIT";
export type LocationSuggestion = { id: string; label: string; subtitle?: string; coordinates: MapCoordinate; resultType?: string };
export type LocationPermissionResult = { granted: boolean; status: Location.PermissionStatus | "unavailable"; message: string };
export type GymSearchResult = { gyms: GymWithStatus[]; source: "geoapify" | "local"; searchCenter: MapCoordinate; message?: string };
export type RoutePreviewResult = {
  coordinates: MapCoordinate[];
  distanceMeters?: number;
  durationSeconds?: number;
  mode: TravelMode;
  source: "geoapify" | "local";
  message?: string;
};

type EdgeGymResponse = { gyms?: Partial<GymWithStatus>[]; searchCenter?: MapCoordinate; mode?: string; reason?: string };
type EdgeSuggestionResponse = { suggestions?: LocationSuggestion[] };
type EdgeRouteResponse = { coordinates?: MapCoordinate[]; distanceMeters?: number; durationSeconds?: number };

const DEFAULT_LOCATION: MapCoordinate = { latitude: 37.7858, longitude: -122.4064 };
const suggestionCache = new Map<string, LocationSuggestion[]>();
const searchCache = new Map<string, GymSearchResult>();

class GymFinderMapService {
  async requestLocationPermission(): Promise<LocationPermissionResult> {
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      const permission = existing.granted ? existing : await Location.requestForegroundPermissionsAsync();
      return {
        granted: permission.granted,
        status: permission.status,
        message: permission.granted ? "Location permission granted." : "Location permission denied. Search for a city, postcode, or address instead."
      };
    } catch {
      return { granted: false, status: "unavailable", message: "Location is unavailable. Search for a city, postcode, or address instead." };
    }
  }

  async getCurrentLocation(permissionAlreadyGranted = false): Promise<MapCoordinate | null> {
    try {
      if (!permissionAlreadyGranted) {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!permission.granted) return null;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: permissionAlreadyGranted ? Location.Accuracy.High : Location.Accuracy.Balanced });
      return { latitude: position.coords.latitude, longitude: position.coords.longitude };
    } catch {
      return null;
    }
  }

  async getLocationSuggestions(query: string, origin?: MapCoordinate): Promise<LocationSuggestion[]> {
    const normalized = query.trim().toLowerCase();
    if (normalized.length < 3 || !supabase) return [];
    const cacheKey = `${normalized}|${origin ? `${origin.latitude.toFixed(2)},${origin.longitude.toFixed(2)}` : "global"}`;
    const cached = suggestionCache.get(cacheKey);
    if (cached) return cached;
    try {
      const { data, error } = await supabase.functions.invoke<EdgeSuggestionResponse>("gym-finder-search", { body: { action: "suggest", query: query.trim(), origin } });
      if (error) return [];
      const suggestions = data?.suggestions ?? [];
      suggestionCache.set(cacheKey, suggestions);
      return suggestions;
    } catch {
      return [];
    }
  }

  async searchGymsNearLocation(options: { query?: string; category: GymCategory; origin: MapCoordinate; exactCenter?: boolean }): Promise<GymSearchResult> {
    const cacheKey = `${options.query?.trim().toLowerCase() ?? ""}|${options.category}|${options.origin.latitude.toFixed(3)}|${options.origin.longitude.toFixed(3)}|${Boolean(options.exactCenter)}`;
    const cached = searchCache.get(cacheKey);
    if (cached) return cached;
    const live = await this.searchGeoapifyPlaces(options);
    if (live) {
      searchCache.set(cacheKey, live);
      return live;
    }
    const local = getGymLocationsWithStatus().filter((gym) => options.category === "All" || gym.category === options.category);
    return {
      gyms: local.map((gym) => ({ ...gym, distanceMiles: getDistanceMiles(options.origin, gym.coordinates), isPreview: true })).sort((a, b) => a.distanceMiles - b.distanceMiles),
      source: "local",
      searchCenter: options.origin,
      message: "Showing cached nearby places while live results reconnect."
    };
  }

  async getRoutePreview(origin: MapCoordinate, destination: MapCoordinate, mode: TravelMode = "WALK"): Promise<RoutePreviewResult> {
    if (supabase) {
      try {
        const { data, error } = await supabase.functions.invoke<EdgeRouteResponse>("gym-finder-route", { body: { origin, destination, travelMode: mode } });
        if (!error && data?.coordinates && data.coordinates.length > 1) {
          return { coordinates: data.coordinates, distanceMeters: data.distanceMeters, durationSeconds: data.durationSeconds, mode, source: "geoapify" };
        }
      } catch { /* use an explicitly approximate fallback */ }
    }
    const distanceMeters = getDistanceMiles(origin, destination) * 1609.344;
    const speedKph = mode === "DRIVE" ? 32 : mode === "BICYCLE" ? 15 : mode === "TRANSIT" ? 24 : 4.8;
    return {
      coordinates: buildStraightLineRoute(origin, destination), distanceMeters, durationSeconds: Math.max(60, Math.round(distanceMeters / 1000 / speedKph * 3600)), mode, source: "local",
      message: mode === "TRANSIT" ? "Public transport is unavailable for this route." : "Only an approximate route is available right now."
    };
  }

  private async searchGeoapifyPlaces(options: { query?: string; category: GymCategory; origin: MapCoordinate; exactCenter?: boolean }): Promise<GymSearchResult | null> {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase.functions.invoke<EdgeGymResponse>("gym-finder-search", {
        body: { action: "places", query: options.query ?? "", category: options.category, origin: options.origin, exactCenter: options.exactCenter }
      });
      if (error || data?.mode !== "geoapify") return null;
      const center = data.searchCenter ?? options.origin;
      return { gyms: normalizeEdgeGyms(data.gyms ?? [], options.origin), source: "geoapify", searchCenter: center, message: data.reason };
    } catch { return null; }
  }

}

function normalizeEdgeGyms(gyms: Partial<GymWithStatus>[], origin: MapCoordinate): GymWithStatus[] {
  return gyms.filter((gym): gym is Partial<GymWithStatus> & { id: string; name: string; coordinates: MapCoordinate } =>
    Boolean(gym.id && gym.name && Number.isFinite(gym.coordinates?.latitude) && Number.isFinite(gym.coordinates?.longitude)))
    .map((gym) => ({
      id: gym.id, name: gym.name, category: gym.category ?? "Gym",
      distanceMiles: gym.distanceMiles ?? getDistanceMiles(origin, gym.coordinates),
      address: gym.address ?? "Address unavailable", neighborhood: gym.neighborhood ?? "Nearby",
      coordinates: gym.coordinates, amenities: gym.amenities ?? [], bestFor: gym.bestFor ?? "Fitness and training",
      rating: gym.rating, reviewCount: gym.reviewCount, openHour: gym.openHour, closeHour: gym.closeHour,
      priceTier: gym.priceTier, openNow: gym.openNow, statusLabel: gym.statusLabel,
      phone: gym.phone, website: gym.website, openingHours: gym.openingHours, isPreview: false
    })).sort((a, b) => a.distanceMiles - b.distanceMiles);
}

function buildStraightLineRoute(origin: MapCoordinate, destination: MapCoordinate) {
  return [origin, { latitude: (origin.latitude + destination.latitude) / 2 + 0.003, longitude: (origin.longitude + destination.longitude) / 2 - 0.003 }, destination];
}
function getDistanceMiles(origin: MapCoordinate, destination: MapCoordinate) {
  const dLat = toRadians(destination.latitude - origin.latitude); const dLon = toRadians(destination.longitude - origin.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(origin.latitude)) * Math.cos(toRadians(destination.latitude)) * Math.sin(dLon / 2) ** 2;
  return Number((3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}
function toRadians(value: number) { return value * Math.PI / 180; }

export const gymFinderMapService = new GymFinderMapService();
export { DEFAULT_LOCATION as defaultGymFinderLocation };
