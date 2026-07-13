import AsyncStorage from "@react-native-async-storage/async-storage";

const FOOD_EMOJIS: Record<string, string> = {
  egg: "\uD83E\uDD5A",
  omelette: "\uD83C\uDF73",
  yogurt: "\uD83E\uDD63",
  berry: "\uD83E\uDED0",
  chicken: "\uD83C\uDF57",
  salad: "\uD83E\uDD57",
  pasta: "\uD83C\uDF5D",
  rice: "\uD83C\uDF5A",
  bread: "\uD83C\uDF5E",
  smoothie: "\uD83E\uDD64",
  coffee: "\u2615",
  tea: "\uD83E\uDED6",
  water: "\uD83D\uDCA7",
  apple: "\uD83C\uDF4E",
  banana: "\uD83C\uDF4C",
  orange: "\uD83C\uDF4A",
  grape: "\uD83C\uDF47",
  strawberry: "\uD83C\uDF53",
  avocado: "\uD83E\uDD51",
  broccoli: "\uD83E\uDD66",
  carrot: "\uD83E\uDD55",
  corn: "\uD83C\uDF3D",
  potato: "\uD83E\uDD54",
  tomato: "\uD83C\uDF45",
  cucumber: "\uD83E\uDD52",
  burger: "\uD83C\uDF54",
  pizza: "\uD83C\uDF55",
  sushi: "\uD83C\uDF63",
  taco: "\uD83C\uDF2E",
  sandwich: "\uD83E\uDD6A",
  soup: "\uD83C\uDF72",
  cake: "\uD83C\uDF70",
  default: "\uD83C\uDF7D\uFE0F"
};

type CachedImage = {
  url: string;
  timestamp: number;
};

const cachePrefix = "fitai:food-image:";
const cacheTtlMs = 7 * 24 * 60 * 60 * 1000;

export const FoodImageService = {
  async getFoodImage(foodName: string, category = "food") {
    const normalizedName = foodName.trim() || "food";
    const cacheKey = `${cachePrefix}${normalizedName.toLowerCase().replace(/\s+/g, "_")}`;

    try {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as CachedImage;
        if (Date.now() - parsed.timestamp < cacheTtlMs) {
          return parsed.url;
        }
      }

      const imageUrl = await fetchFromUnsplash(normalizedName, category) ?? getEmojiFallback(normalizedName);
      await AsyncStorage.setItem(cacheKey, JSON.stringify({ url: imageUrl, timestamp: Date.now() } satisfies CachedImage));
      return imageUrl;
    } catch {
      return getEmojiFallback(normalizedName);
    }
  },

  async getMultipleFoodImages<T extends { name: string; category?: string }>(foods: T[]) {
    return Promise.all(
      foods.map(async (food) => ({
        ...food,
        imageUrl: await FoodImageService.getFoodImage(food.name, food.category ?? "food")
      }))
    );
  },

  getEmojiFallback
};

async function fetchFromUnsplash(query: string, category: string) {
  const accessKey = process.env.EXPO_PUBLIC_UNSPLASH_ACCESS_KEY;
  if (!accessKey) {
    return null;
  }

  try {
    const response = await fetch(
      `https://api.unsplash.com/photos/random?query=${encodeURIComponent(`${query} ${category}`)}&orientation=squarish&count=1`,
      {
        headers: {
          Authorization: `Client-ID ${accessKey}`
        }
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json() as Array<{ urls?: { thumb?: string; small?: string } }>;
    return data[0]?.urls?.thumb ?? data[0]?.urls?.small ?? null;
  } catch {
    return null;
  }
}

function getEmojiFallback(foodName: string) {
  const lowerName = foodName.toLowerCase();
  const emoji = Object.entries(FOOD_EMOJIS).find(([key]) => lowerName.includes(key))?.[1] ?? FOOD_EMOJIS.default;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="#172331"/><circle cx="60" cy="60" r="46" fill="#203040"/><text x="60" y="78" text-anchor="middle" font-size="54">${emoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
