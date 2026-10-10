import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ActivityIndicator, Alert, AppState, FlatList, Image, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import QRCode from "react-native-qrcode-svg";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { useGroupManagement } from "../data/useGroupManagement";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { buildGroupInviteLink, isGroupInviteToken } from "../utils/groupInviteLink";
import { chatT, chatDate, chatTime, chatNumber } from "../utils/chatLocalization";
import { clearPendingGroupInvitation, createGroupInviteBatch, discardGroupInviteBatch, findGroupInviteContacts, joinGroupInvitation, loadGroupInvitation, loadGroupInviteBatch, previewGroupInvitation, runGroupInviteBatch, savePendingGroupInvitation, type GroupInvitation, type GroupInviteBatch, type GroupInvitePreview } from "../services/GroupInvitationService";
import type { ChatContact } from "../services/MessagingService";
import { chatPalette as c } from "../theme/chatPalette";
function Header({ title, onBack }: {
    title: string;
    onBack: () => void;
}) { return <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={chatT("back")} onPress={onBack} style={s.action}><ChevronLeft color={c.text}/></Pressable><Text style={s.title}>{title}</Text></View>; }
function Button({ label, onPress, disabled = false }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
}) { return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[s.button, disabled && { opacity: .5 }]}><Text style={s.buttonText}>{label}</Text></Pressable>; }
export function invitationErrorKey(error: unknown) { const code = (error as {
    code?: string;
})?.code; return code === "22023" || code === "22P02" ? "groupInviteExpired" : code === "54000" ? "groupFull" : code === "42501" ? "groupInviteUnavailable" : code === "PGRST301" ? "statusSession" : "groupInviteFailed"; }
export function GroupQrScreen() {
    useTranslation();
    const { user } = useAuth(), navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>(), { params } = useRoute<RouteProp<RootStackParamList, "GroupQr">>();
    useGroupManagement(params.threadId);
    const scope = `${user?.id}:${params.threadId}`;
    const [record, setRecord] = useState<{
        scope: string;
        data?: GroupInvitation;
        error: boolean;
    }>({ scope: "", error: false }), [sharing, setSharing] = useState(false);
    const svg = useRef<{
        toDataURL: (fn: (base64: string) => void) => void;
    } | null>(null), refresh = useRef<() => void>(() => undefined), shareLock = useRef(false), active = useRef(true);
    const currentScope = useRef(scope);
    currentScope.current = scope;
    useEffect(() => { setSharing(false); }, [scope]);
    const data = record.scope === scope ? record.data : undefined;
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    useEffect(() => {
        let live = true, generation = 0;
        const load = async () => { const request = ++generation; setRecord({ scope, error: false }); try {
            const next = await loadGroupInvitation(params.threadId);
            if (live && generation === request)
                setRecord({ scope, data: next, error: false });
        }
        catch {
            if (live && generation === request)
                setRecord({ scope, error: true });
        } };
        refresh.current = () => void load();
        void load();
        const foreground = AppState.addEventListener("change", state => { if (state === "active")
            void load(); });
        const interval = setInterval(() => { if (AppState.currentState === "active")
            void load(); }, 30000);
        const channel = supabase?.channel(`group-qr:${scope}`).on("postgres_changes", { event: "*", schema: "public", table: "group_invitations", filter: `thread_id=eq.${params.threadId}` }, () => void load()).subscribe();
        return () => { live = false; ++generation; refresh.current = () => undefined; foreground.remove(); clearInterval(interval); if (channel)
            void supabase?.removeChannel(channel); };
    }, [scope]);
    useFocusEffect(useCallback(() => refresh.current(), [scope]));
    const share = async (image: boolean) => {
        if (shareLock.current || !data)
            return;
        shareLock.current = true;
        setSharing(true);
        let file: string | undefined;
        try {
            const latest = await loadGroupInvitation(params.threadId);
            if (!active.current || currentScope.current !== scope)
                return;
            setRecord({ scope, data: latest, error: false });
            const link = buildGroupInviteLink(latest.token);
            if (!image) {
                await Share.share({ message: link });
                return;
            }
            if (latest.token !== data.token) {
                Alert.alert(chatT("groupQr"), chatT("groupQrChanged"));
                return;
            }
            if (!svg.current || !FileSystem.cacheDirectory || !await Sharing.isAvailableAsync())
                throw Error("Sharing unavailable");
            const png = await new Promise<string>((resolve, reject) => { const timer = setTimeout(() => reject(Error("QR export timeout")), 10000); try {
                svg.current!.toDataURL(value => { clearTimeout(timer); resolve(value.replace(/^data:image\/png;base64,/, "")); });
            }
            catch (error) {
                clearTimeout(timer);
                reject(error);
            } });
            file = `${FileSystem.cacheDirectory}group-invitation-${latest.token}.png`;
            await FileSystem.writeAsStringAsync(file, png, { encoding: FileSystem.EncodingType.Base64 });
            if (!active.current || currentScope.current !== scope)
                return;
            await Sharing.shareAsync(file, { mimeType: "image/png", UTI: "public.png", dialogTitle: chatT("groupShareQr") });
        }
        catch {
            if (active.current && currentScope.current === scope)
                Alert.alert(chatT("groupQr"), chatT("groupShareFailed"));
        }
        finally {
            if (file)
                await FileSystem.deleteAsync(file, { idempotent: true }).catch(() => undefined);
            shareLock.current = false;
            if (active.current && currentScope.current === scope)
                setSharing(false);
        }
    };
    return <SafeAreaView style={s.root}><Header title={chatT("groupQr")} onBack={() => navigation.goBack()}/><ScrollView contentContainerStyle={s.card}>{data ? <><Text style={s.title}>{data.title}</Text><Text style={s.help}>{chatT("groupMemberTotal", { total: chatNumber(data.total) })}</Text><View style={s.qr}><QRCode value={buildGroupInviteLink(data.token)} size={220} quietZone={16} color={c.text} backgroundColor="#FFFFFF" getRef={value => { svg.current = value; }}/></View><Text style={s.help}>{chatT("groupInviteExpires", { date: chatDate(data.expiresAt, { year: "numeric", month: "short", day: "numeric" }), time: chatTime(data.expiresAt) })}</Text><Text style={s.help}>{chatT(data.approvalRequired ? "groupApprovalRequired" : "groupImmediateJoin")}</Text><Text style={s.help}>{chatT("groupQrHelp")}</Text><Button label={chatT("groupShareQr")} disabled={sharing} onPress={() => void share(true)}/><Button label={chatT("groupShareLink")} disabled={sharing} onPress={() => void share(false)}/></> : record.error ? <><Text style={s.help}>{chatT("statusLoadFailed")}</Text><Button label={chatT("retry")} onPress={() => refresh.current()}/></> : <ActivityIndicator color={c.primary}/>}</ScrollView></SafeAreaView>;
}
export function GroupInvitationScreen() {
    useTranslation();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>(), { params } = useRoute<RouteProp<RootStackParamList, "GroupInvitation">>(), { user } = useAuth(), { profile } = useProfile();
    const token = (typeof params?.token === "string" ? params.token : "").toLowerCase(), scope = `${user?.id}:${token}`;
    const [record, setRecord] = useState<{
        scope: string;
        data?: GroupInvitePreview;
        error?: ReturnType<typeof invitationErrorKey>;
    }>({ scope: "" }), [attempt, setAttempt] = useState(0), [busy, setBusy] = useState(false);
    const lock = useRef(false), current = useRef(scope);
    current.current = scope;
    const alive = useRef(true);
    useEffect(() => { setBusy(false); }, [scope]);
    const data = record.scope === scope ? record.data : undefined, error = record.scope === scope ? record.error : undefined, ready = Boolean(user && profile.onboardingCompleted);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => { if (!ready && isGroupInviteToken(token))
        void savePendingGroupInvitation(token).catch(() => setRecord({ scope, error: "groupInviteFailed" })); }, [token, ready]);
    useEffect(() => {
        let live = true, generation = 0;
        const load = async (initial = false) => { const request = ++generation; if (initial)
            setRecord({ scope }); try {
            const next = await previewGroupInvitation(token);
            if (live && generation === request)
                setRecord({ scope, data: next });
        }
        catch (error) {
            if (live && generation === request)
                setRecord({ scope, error: invitationErrorKey(error) });
        } };
        void load(true);
        const foreground = AppState.addEventListener("change", state => { if (state === "active")
            void load(); });
        const interval = setInterval(() => { if (AppState.currentState === "active")
            void load(); }, 15000);
        return () => { live = false; ++generation; foreground.remove(); clearInterval(interval); };
    }, [scope, attempt]);
    useFocusEffect(useCallback(() => { setAttempt(n => n + 1); }, [scope]));
    const back = () => { void clearPendingGroupInvitation(undefined, token).catch(() => undefined); if (navigation.canGoBack())
        navigation.goBack();
    else if (user)
        navigation.navigate("Main", { screen: "Community" });
    else
        navigation.navigate("Auth", { screen: "Welcome" }); };
    const accept = async () => {
        if (lock.current || !data)
            return;
        lock.current = true;
        setBusy(true);
        const owner = scope;
        try {
            if (!ready) {
                await savePendingGroupInvitation(token);
                navigation.navigate("Auth", { screen: user ? "Onboarding" : "SignIn" });
                return;
            }
            if (data.isMember) {
                await clearPendingGroupInvitation(undefined, token);
                navigation.replace("ChatDetail", { threadId: data.threadId, threadType: "group" });
                return;
            }
            const result = await joinGroupInvitation(token, user!.id, data.requestStatus === "rejected");
            if (!alive.current || current.current !== owner)
                return;
            if (result.status === "joined" || result.status === "approved") {
                await clearPendingGroupInvitation(undefined, token);
                navigation.replace("ChatDetail", { threadId: result.threadId, threadType: "group" });
            }
            else {
                setAttempt(n => n + 1);
            }
        }
        catch (error) {
            if (alive.current && current.current === owner)
                setRecord({ scope, error: invitationErrorKey(error) });
        }
        finally {
            lock.current = false;
            if (alive.current && current.current === owner)
                setBusy(false);
        }
    };
    const full = Boolean(data && data.total >= 500 && !data.isMember);
    return <SafeAreaView style={s.root}><Header title={chatT("groupInvitation")} onBack={back}/><ScrollView contentContainerStyle={s.card}>{data ? <><Text style={s.title}>{data.title}</Text><Text style={s.help}>{chatT("groupMemberTotal", { total: chatNumber(data.total) })}</Text><Text style={s.help}>{chatT("groupInvitePreviewHelp")}</Text><Text style={s.help}>{chatT(data.approvalRequired ? "groupApprovalRequired" : "groupImmediateJoin")}</Text><Text style={s.help}>{chatT("groupInviteExpires", { date: chatDate(data.expiresAt, { year: "numeric", month: "short", day: "numeric" }), time: chatTime(data.expiresAt) })}</Text>{data.requestStatus ? <Text accessibilityLiveRegion="polite" style={s.help}>{chatT(data.requestStatus === "pending" ? "groupRequestPending" : "groupRequestDeclined")}</Text> : null}{full ? <Text style={s.help}>{chatT("groupFull")}</Text> : null}<Button disabled={busy || ready && (full || data.requestStatus === "pending" && !data.isMember)} label={chatT(!ready ? "groupSignInJoin" : data.isMember ? "groupOpen" : data.requestStatus === "rejected" ? "groupRequestAgain" : data.approvalRequired ? "groupRequestJoin" : "groupJoin")} onPress={() => void accept()}/></> : error ? <><Text accessibilityLiveRegion="polite" style={s.help}>{chatT(error)}</Text><Button label={chatT("retry")} onPress={() => setAttempt(n => n + 1)}/></> : <ActivityIndicator color={c.primary}/>}<Button label={chatT("cancel")} disabled={busy} onPress={back}/></ScrollView></SafeAreaView>;
}
export function GroupInviteContactsScreen() { const { user } = useAuth(), { params } = useRoute<RouteProp<RootStackParamList, "GroupInviteContacts">>(); useGroupManagement(params.threadId); return user ? <InviteContacts key={`${user.id}:${params.threadId}`} userId={user.id} threadId={params.threadId}/> : null; }
function InviteContacts({ userId, threadId }: {
    userId: string;
    threadId: string;
}) {
    useTranslation();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const [query, setQuery] = useState(""), [contacts, setContacts] = useState<ChatContact[]>([]), [selected, setSelected] = useState<ChatContact[]>([]), [batch, setBatch] = useState<GroupInviteBatch>(), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [ready, setReady] = useState(false), [error, setError] = useState(false), [cacheError, setCacheError] = useState(false), [attempt, setAttempt] = useState(0);
    const alive = useRef(true), lock = useRef(false);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => { let active = true; setCacheError(false); void loadGroupInviteBatch(userId, threadId).then(value => { if (active) {
        setBatch(value);
        setReady(true);
        setCacheError(false);
    } }).catch(() => { if (active)
        setCacheError(true); }); return () => { active = false; }; }, [userId, threadId, attempt]);
    useEffect(() => { let active = true; setLoading(true); const timer = setTimeout(() => { void findGroupInviteContacts(query).then(rows => { if (active) {
        setContacts(rows.filter(c => c.id !== userId));
        setError(false);
    } }).catch(() => { if (active)
        setError(true); }).finally(() => { if (active)
        setLoading(false); }); }, 250); return () => { active = false; clearTimeout(timer); }; }, [query, attempt, userId]);
    const send = async () => {
        if (lock.current || !ready || (!batch && !selected.length))
            return;
        lock.current = true;
        setBusy(true);
        const next = batch ?? createGroupInviteBatch(userId, threadId, selected);
        setBatch(next);
        try {
            await runGroupInviteBatch(next, updated => { if (alive.current)
                setBatch(updated); });
        }
        catch {
            if (alive.current)
                setError(true);
        }
        finally {
            lock.current = false;
            if (alive.current)
                setBusy(false);
        }
    };
    const done = Boolean(batch && batch.jobs.every(job => job.status === "sent" || job.status === "member"));
    const close = () => { if (busy)
        return; if (done)
        void discardGroupInviteBatch(userId, threadId).then(() => navigation.goBack()).catch(() => setError(true));
    else
        navigation.goBack(); };
    return <SafeAreaView style={s.root}><Header title={chatT("addGroupMembers")} onBack={close}/><View style={s.contacts}><Text style={s.help}>{chatT("groupContactInviteHelp")}</Text>{!batch ? <TextInput accessibilityLabel={chatT("directorySearch")} placeholder={chatT("nameHandle")} value={query} onChangeText={setQuery} style={s.input}/> : null}{error || cacheError ? <><Text style={s.help}>{chatT("groupInviteFailed")}</Text><Button label={chatT("retry")} disabled={busy} onPress={() => { setAttempt(n => n + 1); if (batch)
        void send(); }}/></> : null}{loading && !batch ? <ActivityIndicator color={c.primary}/> : null}
 {batch ? <FlatList data={batch.jobs} keyExtractor={job => job.id} renderItem={({ item }) => <View style={s.row}><Text style={s.label}>{item.recipient.name}</Text><Text style={s.help}>{chatT(item.status === "sent" ? "groupInviteSent" : item.status === "member" ? "groupAlreadyMember" : item.status === "failed" ? "groupInviteFailed" : "sending")}</Text></View>}/> : <FlatList keyboardShouldPersistTaps="handled" data={contacts} keyExtractor={contact => contact.id} ListEmptyComponent={!loading ? <Text style={s.help}>{chatT("noMatches")}</Text> : null} renderItem={({ item }) => <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected.some(c => c.id === item.id) }} onPress={() => setSelected(rows => rows.some(c => c.id === item.id) ? rows.filter(c => c.id !== item.id) : [...rows, item])} style={[s.row, selected.some(c => c.id === item.id) && { backgroundColor: c.primarySoft }]}>{item.avatarUrl ? <Image source={{ uri: item.avatarUrl }} style={s.avatar}/> : null}<Text style={s.label}>{item.name}</Text></Pressable>}/>}<Button disabled={busy || !ready || !batch && !selected.length} label={chatT(done ? "close" : batch ? "retry" : "groupSendInvites")} onPress={() => done ? close() : void send()}/>{!batch ? <Text style={s.help}>{chatT("groupContactsSelected", { total: chatNumber(selected.length) })}</Text> : null}</View></SafeAreaView>;
}
const s = StyleSheet.create({ root: { flex: 1, backgroundColor: c.background }, header: { flexDirection: "row", alignItems: "center", padding: 8, backgroundColor: c.surface }, action: { minHeight: 48, minWidth: 48, alignItems: "center", justifyContent: "center" }, title: { color: c.text, fontSize: 18, fontWeight: "700", flexShrink: 1 }, card: { padding: 24, gap: 16, alignItems: "center" }, help: { color: c.muted, fontSize: 13, lineHeight: 20 }, qr: { padding: 8, backgroundColor: "white", borderRadius: 16 }, button: { minHeight: 48, alignSelf: "stretch", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: c.primary, borderRadius: 14, justifyContent: "center", alignItems: "center" }, buttonText: { color: "white", fontWeight: "600", fontSize: 14 }, contacts: { padding: 16, gap: 12, flex: 1 }, input: { minHeight: 48, padding: 12, borderWidth: 1, borderColor: c.line, borderRadius: 12, color: c.text }, row: { padding: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: c.line }, label: { color: c.text, fontSize: 14, lineHeight: 21 }, avatar: { width: 40, height: 40, borderRadius: 10 } });
