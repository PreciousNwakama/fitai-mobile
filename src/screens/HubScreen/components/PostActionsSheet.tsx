import { chatT } from "../../../utils/chatLocalization";
import { useTranslation } from "react-i18next";
import { Flag, Info, Sparkles, ThumbsDown, Trash2, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PostReportReason } from "../../../services/PostInteractionService";
import type { HubPost } from "../hooks/useHubData";
import { colors } from "../styles";

const reportReasons: Array<{ id: PostReportReason; label: string }> = [
  { id: "spam", label: "Spam" }, { id: "nudity", label: "Nudity or sexual activity" },
  { id: "hate", label: "Hate speech or symbols" }, { id: "bullying", label: "Bullying or harassment" },
  { id: "scam", label: "Scam or fraud" }, { id: "violence", label: "Violence or dangerous activity" },
  { id: "false_information", label: "False information" }, { id: "other", label: "Something else" }
];

export function PostActionsSheet({ post, ownPost, reporting, why, onClose, onWhy, onManageInterests, onInterested, onNotInterested, onOpenReport, onReport, onDelete }: { post: HubPost | null; ownPost: boolean; reporting: boolean; why: string; onClose: () => void; onWhy: () => void; onManageInterests: () => void; onInterested: () => void; onNotInterested: () => void; onOpenReport: () => void; onReport: (reason: PostReportReason) => void; onDelete: () => void }) {
  useTranslation();
  const insets = useSafeAreaInsets();
  return <Modal transparent visible={Boolean(post)} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <View style={s.overlay}><Pressable accessibilityLabel="Close post actions" style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <View style={s.handle} /><View style={s.header}><View style={{ flex: 1 }}><Text style={s.title}>{reporting ? "Report post" : "Post options"}</Text>{reporting ? <Text style={s.subtitle}>Why are you reporting this post?</Text> : null}</View><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.close}><X color={colors.text} size={22} /></Pressable></View>
        {reporting ? <ScrollView style={{ maxHeight: 430 }}>{reportReasons.map((reason) => <Action key={reason.id} label={reason.label} icon={<Flag color="#E34D6F" size={22} />} danger onPress={() => onReport(reason.id)} />)}</ScrollView> : <ScrollView style={{maxHeight: 480}} keyboardShouldPersistTaps="handled">
          <Action label={chatT("feedWhyTitle")} detail={why} icon={<Info color={colors.text} size={23} />} onPress={onWhy} />
          <Action label={chatT("manageInterests")} icon={<Sparkles color={colors.secondary} size={23} />} onPress={onManageInterests} />
          <Action label="Interested" detail="Show more posts like this" icon={<Sparkles color={colors.secondary} size={23} />} onPress={onInterested} />
          <Action label="Not interested" detail="Hide this post and show fewer like it" icon={<ThumbsDown color={colors.text} size={23} />} onPress={onNotInterested} />
          <Action label="Report post" icon={<Flag color="#E34D6F" size={23} />} danger onPress={onOpenReport} />
          {ownPost ? <Action label="Delete post" detail="Permanently remove this post" icon={<Trash2 color="#D14343" size={23} />} danger onPress={onDelete} /> : null}
        </ScrollView>}
      </View>
    </View>
  </Modal>;
}

function Action({ label, detail, icon, danger, onPress }: { label: string; detail?: string; icon: React.ReactNode; danger?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.action, pressed && s.pressed]}><View style={s.actionIcon}>{icon}</View><View style={{ flex: 1 }}><Text style={[s.actionLabel, danger && s.danger]}>{label}</Text>{detail ? <Text numberOfLines={2} style={s.detail}>{detail}</Text> : null}</View></Pressable>;
}

const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(10,7,18,0.5)" }, backdrop: { flex: 1 }, sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 18, paddingTop: 10, backgroundColor: "#FFFCFF" }, handle: { width: 48, height: 5, borderRadius: 3, alignSelf: "center", backgroundColor: "#D0CBD6", marginBottom: 15 }, header: { flexDirection: "row", alignItems: "center", paddingBottom: 12 }, title: { color: colors.text, fontSize: 23, fontWeight: "900" }, subtitle: { color: colors.muted, fontSize: 13, marginTop: 3 }, close: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#F2EDF8" }, action: { minHeight: 70, flexDirection: "row", alignItems: "center", gap: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#E6E0E9", paddingVertical: 12 }, pressed: { opacity: 0.55 }, actionIcon: { width: 34, alignItems: "center" }, actionLabel: { color: colors.text, fontSize: 16, fontWeight: "800" }, detail: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2 }, danger: { color: "#D1435B" } });
