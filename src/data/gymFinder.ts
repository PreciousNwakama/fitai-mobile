export type GymCategory = "All" | "Gym" | "Studio" | "Outdoor" | "Recovery";

export type GymLocation = {
  id: string;
  name: string;
  category: Exclude<GymCategory, "All">;
  distanceMiles: number;
  rating?: number;
  reviewCount?: number;
  address: string;
  neighborhood: string;
  openHour?: number;
  closeHour?: number;
  priceTier?: "$" | "$$" | "$$$";
  coordinates: {
    latitude: number;
    longitude: number;
  };
  amenities: string[];
  bestFor: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  isPreview?: boolean;
};

export type GymWithStatus = GymLocation & {
  openNow?: boolean;
  statusLabel?: string;
};

export const gymCategories: GymCategory[] = ["All", "Gym", "Studio", "Outdoor", "Recovery"];

export const mockGymLocations: GymLocation[] = [
  {
    id: "pulse-performance",
    name: "Pulse Performance Club",
    category: "Gym",
    distanceMiles: 0.7,
    rating: 4.8,
    reviewCount: 342,
    address: "142 Market Street",
    neighborhood: "Downtown",
    openHour: 5,
    closeHour: 23,
    priceTier: "$$",
    coordinates: { latitude: 37.7893, longitude: -122.4018 },
    amenities: ["Strength", "Cardio", "Showers"],
    bestFor: "Strength training and guided conditioning"
  },
  {
    id: "form-lab",
    name: "Form Lab Studio",
    category: "Studio",
    distanceMiles: 1.1,
    rating: 4.9,
    reviewCount: 188,
    address: "88 Grove Avenue",
    neighborhood: "Civic Center",
    openHour: 6,
    closeHour: 21,
    priceTier: "$$$",
    coordinates: { latitude: 37.7787, longitude: -122.4182 },
    amenities: ["Pilates", "Mobility", "Small groups"],
    bestFor: "Low-impact strength and mobility"
  },
  {
    id: "harbor-run-loop",
    name: "Harbor Run Loop",
    category: "Outdoor",
    distanceMiles: 1.6,
    rating: 4.7,
    reviewCount: 516,
    address: "Pier 3 Promenade",
    neighborhood: "Waterfront",
    openHour: 0,
    closeHour: 24,
    priceTier: "$",
    coordinates: { latitude: 37.7972, longitude: -122.3942 },
    amenities: ["Running", "Walking", "Open air"],
    bestFor: "Zone 2 runs and recovery walks"
  },
  {
    id: "lift-house",
    name: "Lift House Training",
    category: "Gym",
    distanceMiles: 2.2,
    rating: 4.6,
    reviewCount: 274,
    address: "502 Mission Road",
    neighborhood: "South Park",
    openHour: 5,
    closeHour: 22,
    priceTier: "$$",
    coordinates: { latitude: 37.7819, longitude: -122.3971 },
    amenities: ["Free weights", "Coaching", "Sauna"],
    bestFor: "Muscle building and progressive overload"
  },
  {
    id: "recover-room",
    name: "Recover Room",
    category: "Recovery",
    distanceMiles: 2.8,
    rating: 4.8,
    reviewCount: 129,
    address: "19 Oak Lane",
    neighborhood: "Hayes Valley",
    openHour: 8,
    closeHour: 20,
    priceTier: "$$",
    coordinates: { latitude: 37.7764, longitude: -122.4241 },
    amenities: ["Stretch", "Compression", "Cold plunge"],
    bestFor: "Rest days and post-workout recovery"
  },
  {
    id: "stride-studio",
    name: "Stride Studio",
    category: "Studio",
    distanceMiles: 3.4,
    rating: 4.5,
    reviewCount: 221,
    address: "716 Valencia Street",
    neighborhood: "Mission",
    openHour: 6,
    closeHour: 20,
    priceTier: "$$",
    coordinates: { latitude: 37.7603, longitude: -122.4217 },
    amenities: ["HIIT", "Treadmills", "Heart zones"],
    bestFor: "Endurance and interval conditioning"
  }
];

export function getGymLocationsWithStatus(date = new Date()): GymWithStatus[] {
  const hour = date.getHours();

  return mockGymLocations.map((gym) => {
    const openHour = gym.openHour ?? 0;
    const closeHour = gym.closeHour ?? 24;
    const openNow = closeHour === 24
      ? hour >= openHour
      : hour >= openHour && hour < closeHour;

    return {
      ...gym,
      openNow,
      statusLabel: openNow ? `Open until ${formatHour(closeHour)}` : `Opens at ${formatHour(openHour)}`
    };
  });
}

export function filterGymLocations(
  gyms: GymWithStatus[],
  options: { query: string; category: GymCategory }
) {
  const normalizedQuery = options.query.trim().toLowerCase();

  return gyms
    .filter((gym) => options.category === "All" || gym.category === options.category)
    .filter((gym) => {
      if (!normalizedQuery) {
        return true;
      }

      return [
        gym.name,
        gym.category,
        gym.neighborhood,
        gym.address,
        gym.bestFor,
        ...gym.amenities
      ].some((value) => value.toLowerCase().includes(normalizedQuery));
    })
    .sort((left, right) => left.distanceMiles - right.distanceMiles);
}

export function buildDirectionsUrl(gym: GymLocation, platform: "android" | "ios" | "web" | "windows" | "macos", travelMode: "WALK" | "DRIVE" | "BICYCLE" | "TRANSIT" = "WALK") {
  const label = encodeURIComponent(`${gym.name}, ${gym.address}`);
  const destination = `${gym.coordinates.latitude},${gym.coordinates.longitude}`;
  const googleTravelMode = travelMode === "DRIVE" ? "driving" : travelMode === "BICYCLE" ? "bicycling" : travelMode === "TRANSIT" ? "transit" : "walking";

  if (platform === "ios") {
    const appleMode = travelMode === "DRIVE" ? "d" : travelMode === "BICYCLE" ? "b" : travelMode === "TRANSIT" ? "r" : "w";
    return `http://maps.apple.com/?daddr=${destination}&q=${label}&dirflg=${appleMode}`;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=${googleTravelMode}`;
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
