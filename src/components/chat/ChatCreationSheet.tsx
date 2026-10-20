import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../data/auth";
import { createMessageId, searchChatDirectory, type ChatContact } from "../../services/MessagingService";
import { createBroadcast, createChatGroup, loadBroadcastLists, sendBroadcast, type BroadcastList } from "../../services/ChatCreationService";
import { chatT } from "../../utils/chatLocalization";
import { ChatModal } from "./ChatModal";

type Draft = { title: string; members: string[]; message: string; requestId?: string; listId?: string; batchId?: string };
const empty = (): Draft => ({ title: "", members: [], message: "" });
export function ChatCreationSheet({ kind, onClose, onGroup }: { kind: "group" | "broadcast"; onClose: () => void; onGroup: (id: string, title: string) => void }) {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const key = `peefit:creation:${user?.id}:${kind}`;
  const [draft, setDraft] = useState<Draft>(empty);
  const draftRef = useRef(draft);
  const writing = useRef(Promise.resolve());
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [query, setQuery] = useState("");
  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [lists, setLists] = useState<BroadcastList[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const title = chatT(kind === "group" ? "newGroup" : "newBroadcast");
  useEffect(() => {
    let active = true;
    void writing.current.then(() => AsyncStorage.getItem(key)).then(value => {
      if (!active) return;
      const parsed = value ? JSON.parse(value) as Draft : empty();
      draftRef.current = parsed; setDraft(parsed); setReady(true);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [key, attempt]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void Promise.all([searchChatDirectory(query, 100), kind === "broadcast" ? loadBroadcastLists() : Promise.resolve([])]).then(([people, saved]) => {
        if (active) { setContacts(people); setLists(saved); setError(false); }
      }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query, kind, attempt, i18n.language]);
  function update(patch: Partial<Draft>) {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next; setDraft(next);
    writing.current = writing.current.catch(() => undefined).then(() => AsyncStorage.setItem(key, JSON.stringify(next)));
    void writing.current.catch(() => setError(true));
  }
  async function submit(send: boolean) {
    if (lock.current || !ready || !user?.id || !draft.title.trim() || !draft.members.length || send && !draft.message.trim()) return;
    lock.current = true; setBusy(true);
    try {
      const requestId = draftRef.current.requestId ?? createMessageId();
      update({ requestId }); await writing.current;
      if (kind === "group") {
        const id = await createChatGroup(draft.title, draft.members, requestId);
        const name = draft.title;
        update({ ...empty(), requestId: undefined, listId: undefined, batchId: undefined }); await writing.current;
        onGroup(id, name);
      } else {
        const id = draft.listId ?? await createBroadcast(draft.title, draft.members, requestId);
        update({ listId: id }); await writing.current;
        if (send) {
          const batchId = draftRef.current.batchId ?? createMessageId();
          update({ batchId }); await writing.current;
          const count = await sendBroadcast(id, draft.message, batchId);
          update({ message: "", batchId: undefined }); await writing.current;
          Alert.alert(chatT("messageSent"), chatT("broadcastSent", { count }));
        }
        setLists(await loadBroadcastLists());
      }
    } catch { Alert.alert(chatT("updateFailed"), chatT("tryAgain")); }
    finally { lock.current = false; setBusy(false); }
  }
  const frozen = busy || Boolean(draft.requestId);
  return <ChatModal visible title={title} animationType="slide" onRequestClose={busy ? () => undefined : onClose}>
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        {kind === "broadcast" ? <Text style={s.help}>{chatT("recipientListHelp")}</Text> : null}
        {!ready || loading ? <ActivityIndicator accessibilityLabel={chatT("loading")} color="#6D35DB"/> : null}
        {error ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("retry")} onPress={() => setAttempt(value => value + 1)} style={s.button}><Text style={s.white}>{chatT("retry")}</Text></Pressable> : null}
        {kind === "broadcast" && lists.length ? <View><Text accessibilityRole="header" style={s.label}>{chatT("broadcastLists")}</Text>{lists.map(list => <Pressable accessibilityRole="button" disabled={busy || Boolean(draft.batchId)} key={list.id} onPress={() => update({ ...empty(), title: list.title, members: list.recipients, listId: list.id, requestId: list.id, batchId: undefined })} style={s.row}><Text>{list.title}</Text></Pressable>)}</View> : null}
        <Text style={s.label}>{chatT("creationName")}</Text><TextInput accessibilityLabel={chatT("creationName")} editable={ready && !frozen} value={draft.title} maxLength={100} onChangeText={title => update({ title })} style={s.input}/>
        <Text accessibilityLiveRegion="polite" style={s.label}>{chatT("selectedMembers", { count: draft.members.length })}</Text>
        {!frozen ? <><TextInput accessibilityLabel={chatT("directorySearch")} placeholderTextColor="#746B80" placeholder={chatT("nameHandle")} value={query} onChangeText={setQuery} style={s.input}/><Text style={s.label}>{chatT("selectMembers")}</Text>{contacts.map(contact => <Pressable accessibilityRole="checkbox" accessibilityLabel={contact.name} accessibilityState={{ checked: draft.members.includes(contact.id), disabled: !ready }} disabled={!ready} key={contact.id} onPress={() => update({ members: draft.members.includes(contact.id) ? draft.members.filter(id => id !== contact.id) : draft.members.length < (kind === "group" ? 499 : 256) ? [...draft.members, contact.id] : draft.members })} style={s.row}><Text style={{flex:1}}>{contact.name}{contact.handle ? ` (@${contact.handle.replace(/^@/, "")})` : ""}</Text><Text>{draft.members.includes(contact.id) ? "✓" : "○"}</Text></Pressable>)}</> : null}
        {kind === "broadcast" ? <TextInput accessibilityLabel={chatT("broadcastMessage")} placeholderTextColor="#746B80" placeholder={chatT("broadcastMessage")} editable={ready && !busy && !draft.batchId} multiline value={draft.message} maxLength={10000} onChangeText={message => update({message})} style={[s.input,{minHeight:100}]}/> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={chatT(kind === "group" ? "createGroup" : "saveBroadcast")} accessibilityState={{busy,disabled:busy || !ready || !draft.title.trim() || !draft.members.length}} disabled={busy || !ready || !draft.title.trim() || !draft.members.length} onPress={() => void submit(false)} style={s.button}><Text style={s.white}>{chatT(kind === "group" ? "createGroup" : "saveBroadcast")}</Text></Pressable>
        {kind === "broadcast" ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("sendMessage")} disabled={busy || !ready || !draft.message.trim() || !draft.members.length || !draft.title.trim()} onPress={() => void submit(true)} style={s.button}><Text style={s.white}>{chatT("sendMessage")}</Text></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={chatT("cancel")} disabled={busy} onPress={() => { update({ ...empty(), requestId: undefined, listId: undefined, batchId: undefined }); }} style={s.row}><Text>{chatT("cancel")}</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </ChatModal>;
}
const s=StyleSheet.create({help:{color:"#494052",fontSize:14,lineHeight:21},root:{flex:1,backgroundColor:"#FFFDF9"},content:{padding:18,paddingBottom:40},label:{fontSize:16,fontWeight:"700",color:"#241A35",marginVertical:12},input:{minHeight:48,borderRadius:16,padding:14,backgroundColor:"#F1ECF6",color:"#241A35"},row:{minHeight:52,padding:12,flexDirection:"row",alignItems:"center",borderBottomWidth:1,borderBottomColor:"#E8E0F0"},button:{minHeight:48,marginTop:16,padding:14,borderRadius:16,backgroundColor:"#6D35DB",alignItems:"center",justifyContent:"center"},white:{color:"#fff",fontWeight:"700"}});
