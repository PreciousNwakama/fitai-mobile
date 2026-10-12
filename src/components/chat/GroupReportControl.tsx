import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../data/auth";
import { reportGroup, type GroupReportReason } from "../../services/GroupManagementService";
import { chatT, type ChatCopyKey } from "../../utils/chatLocalization";
import { ChatModal } from "./ChatModal";
import { chatPalette as c } from "../../theme/chatPalette";
const reasons: {
    value: GroupReportReason;
    label: ChatCopyKey;
}[] = [{ value: "spam", label: "spam" }, { value: "harassment", label: "harassment" }, { value: "unsafe_content", label: "unsafeContent" }, { value: "other", label: "other" }];
export function GroupReportControl({ threadId }: {
    threadId: string;
}) {
    useTranslation();
    const { user } = useAuth();
    const scope = `${user?.id}:${threadId}`, current = useRef(scope);
    current.current = scope;
    const [open, setOpen] = useState(false), [reason, setReason] = useState<GroupReportReason>("spam"), [notes, setNotes] = useState(""), [busy, setBusy] = useState(false);
    const mounted = useRef(true), locked = useRef(false);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    useEffect(() => { setOpen(false); setNotes(""); setBusy(false); }, [scope]);
    const send = async () => {
        if (!user || locked.current)
            return;
        locked.current = true;
        setBusy(true);
        const owner = scope;
        try {
            await reportGroup(threadId, user.id, reason, notes);
            if (mounted.current && current.current === owner) {
                setOpen(false);
                setNotes("");
                Alert.alert(chatT("reportReceived"), chatT("reportReceivedBody"));
            }
        }
        catch {
            if (mounted.current && current.current === owner)
                Alert.alert(chatT("reportFailed"), chatT("tryAgain"));
        }
        finally {
            locked.current = false;
            if (mounted.current && current.current === owner)
                setBusy(false);
        }
    };
    return <><Pressable accessibilityRole="button" style={s.row} onPress={() => setOpen(true)}><Text style={s.danger}>{chatT("report")}</Text></Pressable>
 <ChatModal title={chatT("report")} visible={open} transparent animationType="fade" onRequestClose={() => { if (!busy)
        setOpen(false); }}><View style={s.overlay}><Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => { if (!busy)
        setOpen(false); }}/><ScrollView keyboardShouldPersistTaps="handled" style={s.sheet} contentContainerStyle={{ padding: 20, gap: 12 }}><Text style={s.text}>{chatT("reportReason")}</Text>{reasons.map(item => <Pressable key={item.value} disabled={busy} accessibilityRole="radio" accessibilityState={{ checked: reason === item.value }} style={[s.row, reason === item.value && { backgroundColor: c.primarySoft }]} onPress={() => setReason(item.value)}><Text style={s.text}>{chatT(item.label)}</Text></Pressable>)}<Text style={s.text}>{chatT("groupReportPrivate")}</Text><TextInput accessibilityLabel={chatT("groupReportNotes")} placeholder={chatT("groupReportNotes")} placeholderTextColor={c.muted} style={s.input} multiline maxLength={2000} value={notes} onChangeText={setNotes} editable={!busy}/><Pressable accessibilityRole="button" disabled={busy} onPress={() => void send()} style={s.submit}><Text style={{ color: "white" }}>{chatT("groupReportSubmit")}</Text></Pressable>{busy ? <ActivityIndicator color={c.primary}/> : null}</ScrollView></View></ChatModal></>;
}
const s = StyleSheet.create({ row: { minHeight: 56, padding: 12, borderBottomWidth: 1, borderBottomColor: c.line, justifyContent: "center" }, danger: { color: "#B43C50", fontSize: 14 }, overlay: { flex: 1, padding: 20, justifyContent: "center", backgroundColor: "rgba(0,0,0,.3)" }, sheet: { maxHeight: "90%", flexGrow: 0, borderRadius: 18, backgroundColor: c.surface }, text: { color: c.text, fontSize: 14, lineHeight: 21 }, input: { minHeight: 100, maxHeight: 200, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, color: c.text, textAlignVertical: "top" }, submit: { minHeight: 48, borderRadius: 12, backgroundColor: c.primary, justifyContent: "center", alignItems: "center" } });
