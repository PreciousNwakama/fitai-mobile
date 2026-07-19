import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, Bookmark, ChevronLeft, Heart, ImagePlus, MessageCircle, MoreHorizontal, Plus, Send, Share2, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import {
  communityCategories,
  createCommunityPost,
  filterCommunityPosts,
  formatCommunityTime,
  loadCommunityPosts,
  toggleCommunityLike,
  toggleCommunitySave,
  type CommunityCategory,
  type CommunityPost
} from "../data/community";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { getFruitEmoji } from "../utils/avatar";

const feedCategories: Array<Exclude<CommunityCategory, "General">> = ["All", "Recipes", "Workouts", "Nutrition", "Motivation"];
const postCategories: Array<Exclude<CommunityCategory, "All">> = ["Recipes", "Workouts", "Nutrition", "Motivation", "General"];

const categoryKeys: Record<CommunityCategory, string> = {
  All: "community.all",
  Recipes: "community.recipes",
  Workouts: "community.workouts",
  Nutrition: "community.nutrition",
  Motivation: "community.motivation",
  General: "community.general"
};

export function CommunityScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile } = useProfile();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CommunityCategory>("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [status, setStatus] = useState("");

  const filteredPosts = useMemo(() => filterCommunityPosts(posts, selectedCategory), [posts, selectedCategory]);
  const authorName = profile.fullName || user?.email?.split("@")[0] || "FitAI Member";

  const loadFeed = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "initial") {
      setLoading(true);
    }
    if (mode === "refresh") {
      setRefreshing(true);
    }

    try {
      const nextPosts = await loadCommunityPosts();
      setPosts(nextPosts);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed("initial");
  }, [loadFeed]);

  async function handleLike(postId: string) {
    HapticService.selection();
    setPosts(await toggleCommunityLike(postId));
  }

  async function handleSave(postId: string) {
    HapticService.selection();
    setPosts(await toggleCommunitySave(postId));
  }

  async function handleShare(post: CommunityPost) {
    HapticService.selection();
    await Share.share({
      title: post.title,
      message: `${post.title}\n\n${post.body}\n\nShared from FitAI`
    });
  }

  async function handleCreatePost(input: { title: string; body: string; category: Exclude<CommunityCategory, "All">; images: string[] }) {
    const nextPosts = await createCommunityPost({
      authorName,
      title: input.title,
      body: input.body,
      category: input.category,
      imageUris: input.images
    });

    setPosts(nextPosts);
    setSelectedCategory("All");
    setComposerOpen(false);
    setStatus(t("community.posted", { defaultValue: "Posted to the community." }));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color="#64748B" size={24} strokeWidth={2.5} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("community.title", { defaultValue: "Community" })}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })} onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Bell color="#64748B" size={21} strokeWidth={2.4} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadFeed("refresh")} tintColor="#3B82F6" />}
        contentContainerStyle={styles.content}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {feedCategories.map((category) => {
            const selected = selectedCategory === category;
            return (
              <Pressable
                key={category}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  HapticService.selection();
                  setSelectedCategory(category);
                }}
                style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}
              >
                <Text style={[styles.filterText, selected && styles.filterTextActive]}>{t(categoryKeys[category], { defaultValue: category })}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {status ? <Text style={styles.statusText}>{status}</Text> : null}

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color="#3B82F6" />
            <Text style={styles.loadingText}>{t("community.loadingPosts", { defaultValue: "Loading community posts..." })}</Text>
          </View>
        ) : null}

        {!loading && filteredPosts.length ? (
          filteredPosts.map((post) => (
            <CommunityPostCard
              key={post.id}
              post={post}
              onLike={() => handleLike(post.id)}
              onSave={() => handleSave(post.id)}
              onShare={() => handleShare(post)}
              onComment={() => setStatus(t("community.commentsComingSoon", { defaultValue: "Comments open from the full post view soon." }))}
              onMore={() => setStatus(t("community.moreOptionsComingSoon", { defaultValue: "More post options are coming soon." }))}
            />
          ))
        ) : null}

        {!loading && !filteredPosts.length ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t("community.noCategoryPosts", { defaultValue: "No posts in this category yet." })}</Text>
            <Text style={styles.emptyText}>{t("community.noCategoryPostsSub", { defaultValue: "Share a recipe, workout win, or motivation note to start the conversation." })}</Text>
          </View>
        ) : null}
      </ScrollView>

      <Pressable accessibilityRole="button" accessibilityLabel={t("community.createPost", { defaultValue: "Create Post" })} onPress={() => setComposerOpen(true)} style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
        <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabGradient}>
          <Plus color="#ffffff" size={30} strokeWidth={2.6} />
        </LinearGradient>
      </Pressable>

      <CreatePostModal
        visible={composerOpen}
        authorName={authorName}
        onClose={() => setComposerOpen(false)}
        onCreate={handleCreatePost}
      />
    </SafeAreaView>
  );
}

function CommunityPostCard({
  post,
  onLike,
  onSave,
  onShare,
  onComment,
  onMore
}: {
  post: CommunityPost;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onComment: () => void;
  onMore: () => void;
}) {
  const { t } = useTranslation();
  const category = t(categoryKeys[post.category], { defaultValue: post.category });
  const quotePost = post.category === "Motivation";

  return (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <View style={styles.avatar}>
          {post.avatarUrl ? (
            <Image source={{ uri: post.avatarUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarEmoji}>{getFruitEmoji(post.authorName)}</Text>
          )}
        </View>
        <View style={styles.authorInfo}>
          <Text numberOfLines={1} style={styles.authorName}>{post.authorName}</Text>
          <Text style={styles.postMeta}>
            {t("community.timeAgo", { time: formatCommunityTime(post.createdAt), defaultValue: `${formatCommunityTime(post.createdAt)} ago` })} <Text style={styles.metaDot}>-</Text> <Text style={styles.categoryText}>{category}</Text>
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onMore} style={({ pressed }) => [styles.moreButton, pressed && styles.pressed]}>
          <MoreHorizontal color="#64748B" size={21} strokeWidth={2.4} />
        </Pressable>
      </View>

      <View style={styles.postBody}>
        {quotePost ? <Text style={styles.quoteTitle}>"{post.title}"</Text> : <Text style={styles.postTitle}>{post.title}</Text>}
        <Text style={styles.postText}>{post.body}</Text>
      </View>

      {post.imageUrl ? (
        <View style={styles.mediaFrame}>
          <Image source={{ uri: post.imageUrl }} style={styles.mediaImage} />
        </View>
      ) : null}

      <View style={styles.actions}>
        <View style={styles.actionLeft}>
          <Pressable accessibilityRole="button" onPress={onLike} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
            <Heart color={post.liked ? "#EF4444" : "#64748B"} fill={post.liked ? "#EF4444" : "transparent"} size={20} strokeWidth={2.4} />
            <Text style={[styles.actionText, post.liked && styles.actionTextLiked]}>{formatCount(post.likes)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onComment} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
            <MessageCircle color="#64748B" size={20} strokeWidth={2.4} />
            <Text style={styles.actionText}>{post.comments.length}</Text>
          </Pressable>
        </View>
        <View style={styles.actionRight}>
          <Pressable accessibilityRole="button" onPress={onShare} style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
            <Share2 color="#64748B" size={20} strokeWidth={2.4} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onSave} style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
            <Bookmark color={post.saved ? "#3B82F6" : "#64748B"} fill={post.saved ? "#3B82F6" : "transparent"} size={20} strokeWidth={2.4} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function CreatePostModal({
  visible,
  authorName,
  onClose,
  onCreate
}: {
  visible: boolean;
  authorName: string;
  onClose: () => void;
  onCreate: (input: { title: string; body: string; category: Exclude<CommunityCategory, "All">; images: string[] }) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<Exclude<CommunityCategory, "All">>("Motivation");
  const [images, setImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function addImage() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.82
    });

    if (!result.canceled) {
      setImages((current) => [...current, ...result.assets.map((asset) => asset.uri)].slice(0, 5));
    }
  }

  async function submit() {
    if (!title.trim() || !body.trim()) {
      return;
    }

    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        body: body.trim(),
        category,
        images
      });
      setTitle("");
      setBody("");
      setCategory("Motivation");
      setImages([]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>{t("community.createPost", { defaultValue: "Create Post" })}</Text>
              <Text style={styles.modalSubtitle}>{authorName}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}>
              <X color="#64748B" size={20} strokeWidth={2.6} />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modalCategories}>
            {postCategories.map((item) => {
              const selected = category === item;
              return (
                <Pressable key={item} accessibilityRole="button" onPress={() => setCategory(item)} style={[styles.modalCategoryPill, selected && styles.modalCategoryPillActive]}>
                  <Text style={[styles.modalCategoryText, selected && styles.modalCategoryTextActive]}>{t(categoryKeys[item], { defaultValue: item })}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput value={title} onChangeText={setTitle} placeholder={t("community.postTitlePlaceholder", { defaultValue: "Post title" })} placeholderTextColor="#94A3B8" style={styles.input} />
          <TextInput value={body} onChangeText={setBody} placeholder={t("community.postPlaceholder", { defaultValue: "Share a recipe, workout win, or motivation note..." })} placeholderTextColor="#94A3B8" multiline style={[styles.input, styles.bodyInput]} />

          {images.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imagePreviewRow}>
              {images.map((uri) => (
                <View key={uri} style={styles.imagePreview}>
                  <Image source={{ uri }} style={styles.imagePreviewImage} />
                  <Pressable accessibilityRole="button" onPress={() => setImages((current) => current.filter((image) => image !== uri))} style={styles.imageRemove}>
                    <X color="#ffffff" size={13} strokeWidth={3} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.modalActions}>
            <Pressable accessibilityRole="button" onPress={addImage} style={({ pressed }) => [styles.addImageButton, pressed && styles.pressed]}>
              <ImagePlus color="#3B82F6" size={18} strokeWidth={2.4} />
              <Text style={styles.addImageText}>{t("community.addImages", { defaultValue: "Add Images" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving || !title.trim() || !body.trim()} onPress={submit} style={({ pressed }) => [styles.submitButton, (!title.trim() || !body.trim()) && styles.submitButtonDisabled, pressed && styles.pressed]}>
              <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.submitGradient}>
                {saving ? <Text style={styles.submitText}>{t("common.saving", { defaultValue: "Saving..." })}</Text> : (
                  <>
                    <Text style={styles.submitText}>{t("community.post", { defaultValue: "Post" })}</Text>
                    <Send color="#ffffff" size={15} strokeWidth={2.5} />
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function formatCount(value: number) {
  if (value >= 1000) {
    return `${Number.parseFloat((value / 1000).toFixed(1))}k`;
  }

  return `${value}`;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F0F4F8"
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.92)"
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 116
  },
  filters: {
    gap: 8,
    paddingBottom: 16
  },
  filterPill: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  filterPillActive: {
    backgroundColor: "#0A1E3D",
    shadowOpacity: 0.2,
    shadowRadius: 24
  },
  filterText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17
  },
  filterTextActive: {
    color: "#FFFFFF"
  },
  statusText: {
    color: "#3B82F6",
    marginBottom: 12,
    paddingHorizontal: 4,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  loadingCard: {
    minHeight: 160,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 16,
    backgroundColor: "#FFFFFF"
  },
  loadingText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  postCard: {
    overflow: "hidden",
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12
  },
  avatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(59,130,246,0.1)",
    borderRadius: 22,
    backgroundColor: "#F8FAFC"
  },
  avatarImage: {
    width: "100%",
    height: "100%"
  },
  avatarEmoji: {
    fontSize: 24
  },
  authorInfo: {
    flex: 1,
    minWidth: 0
  },
  authorName: {
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  postMeta: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16
  },
  metaDot: {
    color: "#94A3B8"
  },
  categoryText: {
    color: "#3B82F6",
    fontWeight: "900"
  },
  moreButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17
  },
  postBody: {
    marginBottom: 12
  },
  postTitle: {
    color: "#0A1E3D",
    marginBottom: 5,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  quoteTitle: {
    color: "#3B82F6",
    paddingVertical: 8,
    fontSize: 18,
    fontStyle: "italic",
    fontWeight: "900",
    lineHeight: 25,
    textAlign: "center"
  },
  postText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 22
  },
  mediaFrame: {
    width: "100%",
    aspectRatio: 16 / 10,
    overflow: "hidden",
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: "#E8EDF5"
  },
  mediaImage: {
    width: "100%",
    height: "100%"
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(10,30,61,0.04)"
  },
  actionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14
  },
  actionRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  actionButton: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 6,
    borderRadius: 8
  },
  actionText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17
  },
  actionTextLiked: {
    color: "#EF4444"
  },
  iconAction: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8
  },
  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
    padding: 24,
    borderRadius: 16,
    backgroundColor: "#FFFFFF"
  },
  emptyTitle: {
    color: "#0A1E3D",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23,
    textAlign: "center"
  },
  emptyText: {
    color: "#64748B",
    marginTop: 6,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    textAlign: "center"
  },
  fab: {
    position: "absolute",
    right: 24,
    bottom: 28,
    width: 60,
    height: 60,
    overflow: "hidden",
    borderRadius: 18,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    elevation: 8
  },
  fabGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  fabPressed: {
    transform: [{ scale: 0.94 }]
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.22)"
  },
  modalCard: {
    maxHeight: "88%",
    padding: 20,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: "#FFFFFF"
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14
  },
  modalTitle: {
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  modalSubtitle: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  modalClose: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  modalCategories: {
    gap: 8,
    paddingBottom: 14
  },
  modalCategoryPill: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#F0F4F8"
  },
  modalCategoryPillActive: {
    backgroundColor: "#0A1E3D"
  },
  modalCategoryText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  modalCategoryTextActive: {
    color: "#FFFFFF"
  },
  input: {
    minHeight: 52,
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    color: "#0A1E3D",
    backgroundColor: "#F8FAFC",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  bodyInput: {
    minHeight: 120,
    textAlignVertical: "top"
  },
  imagePreviewRow: {
    gap: 10,
    paddingBottom: 12
  },
  imagePreview: {
    width: 84,
    height: 84,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#E8EDF5"
  },
  imagePreviewImage: {
    width: "100%",
    height: "100%"
  },
  imageRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "rgba(10,30,61,0.64)"
  },
  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  addImageButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 16,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  addImageText: {
    color: "#3B82F6",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  submitButton: {
    flex: 1,
    minHeight: 48,
    overflow: "hidden",
    borderRadius: 16
  },
  submitButtonDisabled: {
    opacity: 0.45
  },
  submitGradient: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7
  },
  submitText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
