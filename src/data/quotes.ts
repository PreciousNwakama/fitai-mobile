import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "../lib/supabase";

export type QuoteCategory = "nutrition" | "workout" | "mental_health" | "longevity" | "motivation" | "discipline";

export type MotivationQuote = {
  id: number;
  category: QuoteCategory;
  text: string;
  author: string;
  image: string;
};

export type QuoteEngagement = {
  likedQuoteIds: number[];
  savedQuoteIds: number[];
};

export const quoteCategories: Array<{ id: "all" | QuoteCategory; label: string; icon: string }> = [
  { id: "all", label: "All", icon: "✦" },
  { id: "nutrition", label: "Nutrition", icon: "🥗" },
  { id: "workout", label: "Workout", icon: "💪" },
  { id: "mental_health", label: "Mind", icon: "🧠" },
  { id: "longevity", label: "Longevity", icon: "🌿" },
  { id: "motivation", label: "Motivation", icon: "🔥" },
  { id: "discipline", label: "Discipline", icon: "⚡" }
];

const quoteSeeds: Record<QuoteCategory, { image: string; lines: string[] }> = {
  nutrition: {
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&h=700&fit=crop",
    lines: [
      "Eat food that makes you feel alive.",
      "Every meal is an opportunity to nourish your body and soul.",
      "Do not eat less. Eat better.",
      "Food is fuel. Choose premium.",
      "Your plate is the blueprint of your health.",
      "Nutrition is the silent architect of your future.",
      "You cannot out-exercise a careless diet.",
      "Eat vegetables like your future depends on them.",
      "Healthy eating is a way of life, not a temporary diet.",
      "Nourish your body, feed your focus.",
      "Eat the rainbow and move with energy.",
      "Your body deserves honest fuel.",
      "The foundation of health is nutrition.",
      "A strong day often starts with a simple meal.",
      "Choose food that helps you show up again tomorrow.",
      "Small food choices become long-term health signals.",
      "Build your meals around protein, plants, and patience.",
      "Your energy is built bite by bite."
    ]
  },
  workout: {
    image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=900&h=700&fit=crop",
    lines: [
      "The effort you give today becomes tomorrow's strength.",
      "Your body can handle more when your mind stays calm.",
      "The only bad workout is the one that never happens.",
      "Strength comes from returning after resistance.",
      "Stop when the work is done, not when it gets uncomfortable.",
      "Every rep is a vote for who you are becoming.",
      "Train for the life you want to live.",
      "Your future self will thank you for showing up today.",
      "Discipline turns ordinary sessions into transformation.",
      "The body follows what the mind repeats.",
      "Strength is built one honest rep at a time.",
      "Movement is a promise to your future body.",
      "The limit gets quieter every time you train.",
      "Progress is not always visible, but it is always being built.",
      "Be stronger than the excuse that arrived first.",
      "A short workout still counts as momentum.",
      "Your warmup is where commitment becomes motion.",
      "Consistency beats intensity when intensity disappears."
    ]
  },
  mental_health: {
    image: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=900&h=700&fit=crop",
    lines: [
      "A healthy mind is the foundation of a healthy body.",
      "Mental health is a journey, not a finish line.",
      "Be kind to your mind.",
      "Your mind is a garden. Plant what you want to grow.",
      "The greatest wealth is mental peace.",
      "Healing is not linear. Progress still counts.",
      "Stress steals energy. Breathe before you react.",
      "Your mind is your most powerful muscle. Train it gently.",
      "Mental strength is built one challenge at a time.",
      "Peace starts with a quiet mind and a full heart.",
      "Mental health matters every day, not only on hard days.",
      "You are not every thought that passes through you.",
      "Take care of your mind as carefully as your body.",
      "Rest is not weakness.",
      "A calm mind is a powerful mind.",
      "Your nervous system deserves recovery too.",
      "Slow breathing is still training.",
      "Protect your peace like a personal record."
    ]
  },
  longevity: {
    image: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=900&h=700&fit=crop",
    lines: [
      "Invest in your body today so you can enjoy life tomorrow.",
      "The best time to start was yesterday. The next best is now.",
      "Live well. Age well.",
      "Longevity is not just living longer, but living better.",
      "Your older self is counting on today's choices.",
      "Health is the crown that lets life feel possible.",
      "The fountain of youth is consistent movement.",
      "Good health is not a luxury. It is a foundation.",
      "Aging is inevitable. Decline is negotiable.",
      "Train like you plan to use your body for decades.",
      "The best investment is in your health.",
      "Health is wealth you can feel.",
      "Do not count the years. Make the years strong.",
      "Stay healthy. Stay curious. Stay moving.",
      "Your health is your greatest asset.",
      "Longevity loves ordinary habits done repeatedly.",
      "A walk today is a vote for independence later.",
      "Strong legs are a retirement plan."
    ]
  },
  motivation: {
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=900&h=700&fit=crop",
    lines: [
      "Small steps every day lead to big results over time.",
      "You do not have to be extreme. Just be consistent.",
      "Progress is progress, no matter how small.",
      "Your only competition is who you were yesterday.",
      "Fall seven times. Stand up eight.",
      "Believe you can, then act like it.",
      "Momentum begins with one honest action.",
      "The quiet work is still working.",
      "You are closer than the day you started.",
      "Make today a promise kept.",
      "A better routine starts with one better choice.",
      "Do the next right thing.",
      "Energy follows action.",
      "You do not need perfect. You need present.",
      "The comeback is built in private.",
      "Start where you are. Use what you have.",
      "Your pace is still a pace.",
      "Keep going until consistency feels normal."
    ]
  },
  discipline: {
    image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&h=700&fit=crop",
    lines: [
      "Discipline is self-respect in motion.",
      "Do it for the version of you that refuses to quit.",
      "Routine is how motivation becomes reliable.",
      "The plan works when you keep showing up.",
      "Consistency is louder than intention.",
      "You build trust with yourself by keeping small promises.",
      "The best routine is the one you repeat.",
      "A missed day is feedback, not failure.",
      "Win the morning and protect the evening.",
      "Make the healthy choice easier to repeat.",
      "Discipline is not punishment. It is direction.",
      "Your habits are the architecture of your future.",
      "Make showing up non-negotiable.",
      "Do the simple thing with serious consistency.",
      "The basics work when you work the basics.",
      "Great results are boring before they are impressive.",
      "Let your actions outvote your mood.",
      "Your standards become your story."
    ]
  }
};

export const QUOTES: MotivationQuote[] = Object.entries(quoteSeeds).flatMap(([category, seed], categoryIndex) =>
  seed.lines.map((text, index) => ({
    id: categoryIndex * 100 + index + 1,
    category: category as QuoteCategory,
    text,
    author: "FitAI",
    image: seed.image
  }))
);

const savedQuotesKey = "fitai:community:saved-quotes";
const likedQuotesKey = "fitai:community:liked-quotes";

export function getQuoteOfTheDay(date = new Date()) {
  const daySeed = Math.floor(date.getTime() / 86400000);
  return QUOTES[daySeed % QUOTES.length];
}

export function getDailyFeaturedQuotes(count = 3, date = new Date()) {
  const daySeed = Math.floor(date.getTime() / 86400000);
  return Array.from({ length: count }, (_, index) => QUOTES[(daySeed + index * 17) % QUOTES.length]);
}

export async function loadQuoteEngagement(userId?: string | null): Promise<QuoteEngagement> {
  if (supabase && userId) {
    const [{ data: likeRows }, { data: saveRows }] = await Promise.all([
      supabase.from("quote_likes").select("quote_id").eq("user_id", userId),
      supabase.from("user_saves").select("content_id").eq("user_id", userId).eq("content_type", "quote")
    ]);

    return {
      likedQuoteIds: (likeRows ?? []).map((row) => Number(row.quote_id)).filter(Number.isFinite),
      savedQuoteIds: (saveRows ?? []).map((row) => Number(row.content_id)).filter(Number.isFinite)
    };
  }

  const [likedRaw, savedRaw] = await Promise.all([
    AsyncStorage.getItem(likedQuotesKey),
    AsyncStorage.getItem(savedQuotesKey)
  ]);

  return {
    likedQuoteIds: parseNumberList(likedRaw),
    savedQuoteIds: parseNumberList(savedRaw)
  };
}

export async function toggleQuoteLike(quoteId: number, userId?: string | null) {
  if (supabase && userId) {
    const { data: existing } = await supabase
      .from("quote_likes")
      .select("id")
      .eq("user_id", userId)
      .eq("quote_id", quoteId)
      .maybeSingle<{ id: string }>();

    if (existing) {
      await supabase.from("quote_likes").delete().eq("id", existing.id);
    } else {
      await supabase.from("quote_likes").insert({ user_id: userId, quote_id: quoteId });
    }

    return loadQuoteEngagement(userId);
  }

  const current = parseNumberList(await AsyncStorage.getItem(likedQuotesKey));
  const next = current.includes(quoteId) ? current.filter((id) => id !== quoteId) : [...current, quoteId];
  await AsyncStorage.setItem(likedQuotesKey, JSON.stringify(next));
  return loadQuoteEngagement();
}

export async function toggleQuoteSave(quoteId: number, userId?: string | null) {
  if (supabase && userId) {
    const { data: existing } = await supabase
      .from("user_saves")
      .select("id")
      .eq("user_id", userId)
      .eq("content_type", "quote")
      .eq("content_id", String(quoteId))
      .maybeSingle<{ id: string }>();

    if (existing) {
      await supabase.from("user_saves").delete().eq("id", existing.id);
    } else {
      await supabase.from("user_saves").insert({ user_id: userId, content_type: "quote", content_id: String(quoteId) });
    }

    return loadQuoteEngagement(userId);
  }

  const current = parseNumberList(await AsyncStorage.getItem(savedQuotesKey));
  const next = current.includes(quoteId) ? current.filter((id) => id !== quoteId) : [...current, quoteId];
  await AsyncStorage.setItem(savedQuotesKey, JSON.stringify(next));
  return loadQuoteEngagement();
}

export async function trackQuoteShare(quoteId: number, platform = "native_share") {
  if (!supabase) {
    return;
  }

  await supabase.from("quote_shares").insert({
    quote_id: quoteId,
    platform
  });
}

function parseNumberList(value: string | null) {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}
