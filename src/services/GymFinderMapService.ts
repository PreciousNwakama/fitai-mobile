import * as Location from "expo-location";

import { filterGymLocations, getGymLocationsWithStatus, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import { supabase } from "../lib/supabase";

export type MapCoordinate = {
  latitude: number;
  longitude: number;
};

export type LocationPermissionResult = {
  granted: boolean;
  status: Location.PermissionStatus | "unavailable";
  message: string;
};

export type GymSearchResult = {
  gyms: GymWithStatus[];
  source: "geoapify" | "local";
  message?: string;
};

export type RoutePreviewResult = {
  coordinates: MapCoordinate[];
  source: "geoapify" | "local";
  message?: string;
};

export type TravelMode = "WALK" | "DRIVE" | "BICYCLE";

type EdgeGymResponse = {
  gyms?: Partial<GymWithStatus>[];
};

type EdgeRouteResponse = {
  coordinates?: MapCoordinate[];
};

const DEFAULT_LOCATION: MapCoordinate = {
  latitude: 37.7858,
  longitude: -122.4064
};

const fallbackMessage = "Using local preview data until live Geoapify Places is connected.";

class GymFinderMapService {
  async requestLocationPermission(): Promise<LocationPermissionResult> {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();

      return {
        granted: permission.granted,
        status: permission.status,
        message: permission.granted
          ? "Location permission granted."
          : "Location permission denied. Peefit will use preview map results."
      };
    } catch {
      return {
        granted: false,
        status: "unavailable",
        message: "Location permissions are unavailable in this runtime. Peefit will use preview map results."
      };
    }
  }

  async getCurrentLocation(): Promise<MapCoordinate> {
    try {
      const permission = await this.requestLocationPermission();
      if (!permission.granted) {
        return DEFAULT_LOCATION;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });

      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };
    } catch {
      return DEFAULT_LOCATION;
    }
  }

  async searchGymsNearLocation(options: {
    query: string;
    category: GymCategory;
    origin: MapCoordinate;
  }): Promise<GymSearchResult> {
    const geoapifyResult = await this.searchGeoapifyPlaces(options);
    if (geoapifyResult) {
      return geoapifyResult;
    }

    return {
      gyms: this.searchLocalGyms(options),
      source: "local",
      message: fallbackMessage
    };
  }

  async getRoutePreview(origin: MapCoordinate, destination: MapCoordinate, travelMode: TravelMode = "WALK"): Promise<RoutePreviewResult> {
    const geoapifyResult = await this.getGeoapifyRoutePreview(origin, destination, travelMode);
    if (geoapifyResult) {
      return geoapifyResult;
    }

    return {
      coordinates: buildStraightLineRoute(origin, destination),
      source: "local",
      message: "Route preview is approximate until live route data is connected."
    };
  }

  private async searchGeoapifyPlaces(options: {
    query: string;
    category: GymCategory;
    origin: MapCoordinate;
  }): Promise<GymSearchResult | null> {
    if (!supabase) {
      return null;
    }

    try {
      const { data, error } = await supabase.functions.invoke<EdgeGymResponse>("gym-finder-search", {
        body: {
          query: options.query,
          category: options.category,
          origin: options.origin,
          includedTypes: ["gym", "fitness_center", "sports_club"]
        }
      });

      if (error || !data?.gyms?.length) {
        return null;
      }

      return {
        gyms: normalizeEdgeGyms(data.gyms, options.origin),
        source: "geoapify"
      };
    } catch {
      return null;
    }
  }

  private async getGeoapifyRoutePreview(
    origin: MapCoordinate,
    destination: MapCoordinate,
    travelMode: TravelMode
  ): Promise<RoutePreviewResult | null> {
    if (!supabase) {
      return null;
    }

    try {
      const { data, error } = await supabase.functions.invoke<EdgeRouteResponse>("gym-finder-route", {
        body: {
          origin,
          destination,
          travelMode
        }
      });

      if (error || !data?.coordinates || data.coordinates.length < 2) {
        return null;
      }

      return {
        coordinates: data.coordinates,
        source: "geoapify"
      };
    } catch {
      return null;
    }
  }

  private searchLocalGyms(options: {
    query: string;
    category: GymCategory;
    origin: MapCoordinate;
  }) {
    return filterGymLocations(getGymLocationsWithStatus(), {
      query: options.query,
      category: options.category
    }).map((gym) => ({
      ...gym,
      distanceMiles: getDistanceMiles(options.origin, gym.coordinates)
    }));
  }
}

function normalizeEdgeGyms(gyms: Partial<GymWithStatus>[], origin: MapCoordinate): GymWithStatus[] {
  const now = new Date();
  const fallbackOpenHour = 6;
  const fallbackCloseHour = 22;

  return gyms
    .filter((gym): gym is Partial<GymWithStatus> & { id: string; name: string; coordinates: MapCoordinate } =>
      Boolean(gym.id && gym.name && gym.coordinates?.latitude && gym.coordinates?.longitude)
    )
    .map((gym) => {
      const openHour = gym.openHour ?? fallbackOpenHour;
      const closeHour = gym.closeHour ?? fallbackCloseHour;
      const openNow = typeof gym.openNow === "boolean"
        ? gym.openNow
        : isOpenNow(now.getHours(), openHour, closeHour);

      return {
        id: gym.id,
        name: gym.name,
        category: gym.category ?? "Gym",
        distanceMiles: gym.distanceMiles ?? getDistanceMiles(origin, gym.coordinates),
        rating: gym.rating ?? 4.7,
        reviewCount: gym.reviewCount ?? 0,
        address: gym.address ?? "Address unavailable",
        neighborhood: gym.neighborhood ?? "Nearby",
        openHour,
        closeHour,
        priceTier: gym.priceTier ?? "$$",
        coordinates: gym.coordinates,
        amenities: gym.amenities ?? ["Fitness", "Training"],
        bestFor: gym.bestFor ?? "Nearby fitness and training",
        openNow,
        statusLabel: openNow ? `Open until ${formatHour(closeHour)}` : `Opens at ${formatHour(openHour)}`
      };
    })
    .sort((left, right) => left.distanceMiles - right.distanceMiles);
}

function buildStraightLineRoute(origin: MapCoordinate, destination: MapCoordinate) {
  const midpoint: MapCoordinate = {
    latitude: (origin.latitude + destination.latitude) / 2 + 0.003,
    longitude: (origin.longitude + destination.longitude) / 2 - 0.003
  };

  return [origin, midpoint, destination];
}

function getDistanceMiles(origin: MapCoordinate, destination: MapCoordinate) {
  const earthRadiusMiles = 3958.8;
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLon = toRadians(destination.longitude - origin.longitude);
  const originLat = toRadians(origin.latitude);
  const destinationLat = toRadians(destination.latitude);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(originLat) * Math.cos(destinationLat) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Number((earthRadiusMiles * c).toFixed(1));
}

function isOpenNow(hour: number, openHour: number, closeHour: number) {
  return closeHour === 24 ? hour >= openHour : hour >= openHour && hour < closeHour;
}

function formatHour(hour: number) {
  if (hour === 0 || hour === 24) {
    return "12 AM";
  }

  if (hour === 12) {
    return "12 PM";
  }

  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

export const gymFinderMapService = new GymFinderMapService();
export { DEFAULT_LOCATION as defaultGymFinderLocation };
