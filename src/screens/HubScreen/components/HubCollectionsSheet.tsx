import { Bookmark, Check, Sparkles, X } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";

type Collection = "saved" | "highlight";

export function HubCollectionsSheet({ visible, posts, onClose }: { visible: boolean; posts: HubPost[]; onClose: () => void }) {
  const [collection, setCollection] = useState<Collection>("saved");
  const saved = posts.filter((post) => post.saved);
  const highlighted = posts.filter((post) => post.liked || post.saved || post.comments > 0);
  const items = collection === "saved" ? saved : highlighted;

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close collections" onPress={onClose} style={{ flex: 1 }} />
      <View style={[styles.sheet, { maxHeight: "74%" }]}>
        <View style={styles.grabber} />
        <View style={styles.row}><View style={{ flex: 1 }}><Text style={styles.sheetTitle}>Your Hub collections</Text><Text style={styles.sheetText}>Keep the posts that matter to you close.</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close collections" onPress={onClose} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><X color={colors.text} size={21} strokeWidth={2.5} /></Pressable></View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
          <Pressable accessibilityRole="tab" accessibilityState={{ selected: collection === "saved" }} onPress={() => setCollection("saved")} style={({ pressed }) => [styles.collectionTab, collection === "saved" && styles.collectionTabActive, pressed && styles.pressed]}><Bookmark color={collection === "saved" ? "#fff" : colors.primary} size={17} /><Text style={[styles.collectionTabText, collection === "saved" && styles.collectionTabTextActive]}>Saved <Text style={{ fontSize: 10 }}>({saved.length})</Text></Text></Pressable>
          <Pressable accessibilityRole="tab" accessibilityState={{ selected: collection === "highlight" }} onPress={() => setCollection("highlight")} style={({ pressed }) => [styles.collectionTab, collection === "highlight" && styles.collectionTabActive, pressed && styles.pressed]}><Sparkles color={collection === "highlight" ? "#fff" : colors.primary} size={17} /><Text style={[styles.collectionTabText, collection === "highlight" && styles.collectionTabTextActive]}>Highlight <Text style={{ fontSize: 10 }}>({highlighted.length})</Text></Text></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 10, paddingBottom: 12 }}>
          {items.length ? items.map((post) => <View key={post.id} style={styles.collectionRow}><View style={styles.collectionIcon}>{collection === "saved" ? <Bookmark color={colors.primary} size={18} fill={colors.primary} /> : <Check color={colors.secondary} size={18} strokeWidth={2.8} />}</View><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.collectionTitle}>{post.title}</Text><Text numberOfLines={2} style={styles.collectionBody}>{post.body}</Text><Text style={styles.collectionMeta}>{post.author} · {post.category}</Text></View></View>) : <View style={styles.collectionEmpty}><View style={styles.collectionEmptyIcon}>{collection === "saved" ? <Bookmark color={colors.primary} size={24} /> : <Sparkles color={colors.primary} size={24} />}</View><Text style={styles.collectionEmptyTitle}>{collection === "saved" ? "No saved posts yet" : "No highlights yet"}</Text><Text style={styles.collectionEmptyText}>{collection === "saved" ? "Tap the bookmark on a feed post to keep it here." : "Posts you like, save, comment on, or repost will appear here."}</Text></View>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
