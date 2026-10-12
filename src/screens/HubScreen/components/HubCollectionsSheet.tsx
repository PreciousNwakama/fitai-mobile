import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../../data/auth";
import { SavedPostsCollection } from "../../../components/SavedPostsCollection";
import type { HubPost } from "../hooks/useHubData";
export function HubCollectionsSheet({ visible, onClose }: { visible: boolean; posts?: HubPost[]; onClose: () => void }) {
  const { user } = useAuth(); const { t } = useTranslation();
  return <Modal visible={visible} onRequestClose={onClose}><View style={{ flex: 1, backgroundColor: "#F5F0EB", padding: 24 }}><Pressable accessibilityRole="button" onPress={onClose} style={{ paddingVertical: 18 }}><Text>{t("common.close")}</Text></Pressable><Text style={{ fontSize: 24, fontWeight: "bold" }}>{t("savedPosts.pageTitle")}</Text><ScrollView>{visible && user ? <SavedPostsCollection key={user.id} userId={user.id} /> : null}</ScrollView></View></Modal>;
}
