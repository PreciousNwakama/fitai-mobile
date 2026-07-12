import AsyncStorage from "@react-native-async-storage/async-storage";

export type CommunityCategory = "All" | "Nutrition" | "Workout" | "Progress" | "Mindset";

export type CommunityComment = {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
};

export type CommunityPost = {
  id: string;
  authorName: string;
  authorInitials: string;
  category: Exclude<CommunityCategory, "All">;
  title: string;
  body: string;
  createdAt: string;
  likes: number;
  comments: CommunityComment[];
  saved: boolean;
  liked: boolean;
  accentColor: string;
};

export const communityCategories: CommunityCategory[] = ["All", "Nutrition", "Workout", "Progress", "Mindset"];

const communityPostsKey = "fitai:community:posts";

const mockCommunityPosts: CommunityPost[] = [
  {
    id: "protein-breakfast",
    authorName: "Maya Chen",
    authorInitials: "MC",
    category: "Nutrition",
    title: "Protein oats finally clicked",
    body: "Swapped sweet cereal for oats, Greek yogurt, berries, and cinnamon. Same comfort, much better energy.",
    createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    likes: 34,
    comments: [
      {
        id: "protein-breakfast-1",
        authorName: "Jordan",
        text: "This is the easiest breakfast upgrade.",
        createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#006b5f"
  },
  {
    id: "zone-two-run",
    authorName: "Andre Lewis",
    authorInitials: "AL",
    category: "Workout",
    title: "Kept the run easy today",
    body: "The win was not going faster. 28 minutes in zone 2 and I actually feel better after.",
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    likes: 58,
    comments: [],
    saved: true,
    liked: true,
    accentColor: "#0058be"
  },
  {
    id: "weekly-checkin",
    authorName: "Priya Singh",
    authorInitials: "PS",
    category: "Progress",
    title: "Three workouts logged this week",
    body: "Not perfect, but consistent. The calendar view is making it easier to see the pattern.",
    createdAt: new Date(Date.now() - 1000 * 60 * 220).toISOString(),
    likes: 41,
    comments: [
      {
        id: "weekly-checkin-1",
        authorName: "FitAI",
        text: "That is exactly the kind of streak worth protecting.",
        createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString()
      }
    ],
    saved: false,
    liked: false,
    accentColor: "#a43073"
  }
];

export async function loadCommunityPosts() {
  const storedPosts = await AsyncStorage.getItem(communityPostsKey);
  if (!storedPosts) {
    return mockCommunityPosts;
  }

  try {
    const parsedPosts = JSON.parse(storedPosts);
    return Array.isArray(parsedPosts) ? parsedPosts as CommunityPost[] : mockCommunityPosts;
  } catch {
    return mockCommunityPosts;
  }
}

export async function saveCommunityPosts(posts: CommunityPost[]) {
  await AsyncStorage.setItem(communityPostsKey, JSON.stringify(posts));
}

export async function createCommunityPost(input: {
  authorName: string;
  category: Exclude<CommunityCategory, "All">;
  title: string;
  body: string;
}) {
  const currentPosts = await loadCommunityPosts();
  const nextPost: CommunityPost = {
    id: `local-${Date.now()}`,
    authorName: input.authorName,
    authorInitials: buildInitials(input.authorName),
    category: input.category,
    title: input.title,
    body: input.body,
    createdAt: new Date().toISOString(),
    likes: 0,
    comments: [],
    saved: false,
    liked: false,
    accentColor: getCategoryAccent(input.category)
  };
  const nextPosts = [nextPost, ...currentPosts];

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function toggleCommunityLike(postId: string) {
  const currentPosts = await loadCommunityPosts();
  const nextPosts = currentPosts.map((post) => {
    if (post.id !== postId) {
      return post;
    }

    return {
      ...post,
      liked: !post.liked,
      likes: post.liked ? Math.max(post.likes - 1, 0) : post.likes + 1
    };
  });

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function toggleCommunitySave(postId: string) {
  const currentPosts = await loadCommunityPosts();
  const nextPosts = currentPosts.map((post) => post.id === postId ? { ...post, saved: !post.saved } : post);

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export async function addCommunityComment(postId: string, authorName: string, text: string) {
  const currentPosts = await loadCommunityPosts();
  const nextPosts = currentPosts.map((post) => {
    if (post.id !== postId) {
      return post;
    }

    return {
      ...post,
      comments: [
        ...post.comments,
        {
          id: `${postId}-${Date.now()}`,
          authorName,
          text,
          createdAt: new Date().toISOString()
        }
      ]
    };
  });

  await saveCommunityPosts(nextPosts);
  return nextPosts;
}

export function filterCommunityPosts(posts: CommunityPost[], category: CommunityCategory) {
  return category === "All" ? posts : posts.filter((post) => post.category === category);
}

export function formatCommunityTime(value: string) {
  const diffMinutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));

  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h`;
  }

  return `${Math.round(diffHours / 24)}d`;
}

function buildInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "FA";
}

function getCategoryAccent(category: Exclude<CommunityCategory, "All">) {
  switch (category) {
    case "Nutrition":
      return "#006b5f";
    case "Workout":
      return "#0058be";
    case "Progress":
      return "#a43073";
    case "Mindset":
      return "#f97316";
  }
}
