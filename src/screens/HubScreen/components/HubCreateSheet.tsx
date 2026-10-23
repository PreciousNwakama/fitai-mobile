import { Grid3X3, ImagePlus, Radio, Search, X } from "lucide-react-native";
import {useTranslation} from "react-i18next";
import {ProfileQrActions} from "../../../components/ProfileQrActions";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, styles } from "../styles";

export type HubCreateType = "post" | "story" | "live" | "people" | "scanQr" | "myQr";
import { hubFeatureVisible } from "../../../config/hubRelease";

/** The Hub create menu mirrors the Me screen's create sheet so both entry points
 * expose the same community publishing actions. */
export function HubCreateSheet({ visible, onClose, onSelect }: { visible: boolean; onClose: () => void; onSelect: (type: HubCreateType) => void }) {
  const insets=useSafeAreaInsets();
  const {t}=useTranslation();
  const options: Array<{ id: HubCreateType; label: string; icon: typeof Grid3X3 }> = [
    { id: "post", label: "Post", icon: Grid3X3 },
    { id: "story", label: "Story", icon: ImagePlus },
    { id: "live", label: "Live", icon: Radio },
    { id: "people", label: t("peopleSearch.title"), icon: Search }
  ];

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close create menu" onPress={onClose} style={{ flex: 1 }} />
      <ScrollView keyboardShouldPersistTaps="handled" style={{maxHeight:"90%"}} contentContainerStyle={[styles.sheet,{paddingBottom:Math.max(30,insets.bottom+20)}]}>
        <View style={styles.grabber} />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetTitle}>Create</Text>
            <Text style={styles.sheetText}>Share a moment with your Peefit community</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close create menu" onPress={onClose} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><X color={colors.text} size={21} strokeWidth={2.5} /></Pressable>
        </View>
        <View style={{ marginTop: 12 }}>
          {options.filter(option => hubFeatureVisible(option.id)).map(({ id, label, icon: Icon }) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={id==="people"?label:`Create ${label}`} onPress={() => onSelect(id)} style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}>
            <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft }}><Icon color={colors.primary} size={22} strokeWidth={2.4} /></View>
            <Text style={styles.sheetRowText}>{label}</Text>
          </Pressable>)}
          <ProfileQrActions onScan={()=>onSelect("scanQr")} onShow={()=>onSelect("myQr")}/>
        </View>
      </ScrollView>
    </View>
  </Modal>;
}
