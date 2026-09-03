import { Film, Grid3X3, ImagePlus, Radio, Sparkles, X } from "lucide-react-native";
import { Modal, Pressable, Text, View } from "react-native";
import { colors, styles } from "../styles";

export type HubCreateType = "reel" | "post" | "story" | "highlight" | "live";

/** The Hub create menu mirrors the Me screen's create sheet so both entry points
 * expose the same community publishing actions. */
export function HubCreateSheet({ visible, onClose, onSelect }: { visible: boolean; onClose: () => void; onSelect: (type: HubCreateType) => void }) {
  const options: Array<{ id: HubCreateType; label: string; icon: typeof Film; isNew?: boolean }> = [
    { id: "reel", label: "Reel", icon: Film, isNew: true },
    { id: "post", label: "Post", icon: Grid3X3 },
    { id: "story", label: "Story", icon: ImagePlus },
    { id: "highlight", label: "Highlight", icon: Sparkles },
    { id: "live", label: "Live", icon: Radio }
  ];

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close create menu" onPress={onClose} style={{ flex: 1 }} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetTitle}>Create</Text>
            <Text style={styles.sheetText}>Share a moment with your FitAI community</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close create menu" onPress={onClose} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><X color={colors.text} size={21} strokeWidth={2.5} /></Pressable>
        </View>
        <View style={{ marginTop: 12 }}>
          {options.map(({ id, label, icon: Icon, isNew }) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Create ${label}`} onPress={() => onSelect(id)} style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}>
            <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft }}><Icon color={colors.primary} size={22} strokeWidth={2.4} /></View>
            <Text style={styles.sheetRowText}>{label}</Text>
            {isNew ? <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: colors.primarySoft }}><Text style={styles.smallButtonText}>New</Text></View> : null}
          </Pressable>)}
        </View>
      </View>
    </View>
  </Modal>;
}
