import { ChannelPhotoPicker } from "../components/ChannelPhotoPicker";
import { ChannelAvatar } from "../components/ChannelAvatar";
import { setChannelProfilePhoto,type ChannelPhotoSelection } from "../services/ChannelPhotoService";
import { useCallback, useRef, useState } from "react";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import {
  loadChannelDashboard,
  loadChannelMembers,
  loadChannelRequests,
  reviewChannelRequest,
  setChannelModerator,
  subscribeChannelManagement,
  updateChannelInformation,
  type ChannelDashboard,
  type ChannelInformation,
  type ManagedMember,
  type ManagedRequest,
  type MemberCursor,
  type RequestCursor,
} from "../services/ChannelManagementService";

type Navigation = NativeStackNavigationProp<RootStackParamList>;
function Button({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        (disabled || pressed) && { opacity: 0.55 },
      ]}
    >
      <Text style={s.buttonText}>{label}</Text>
    </Pressable>
  );
}
function Frame({
  title,
  children,
  loading,
  error,
  retry,
}: {
  title: string;
  children?: React.ReactNode;
  loading: boolean;
  error: boolean;
  retry: () => void;
}) {
  const navigation = useNavigation<Navigation>(),
    { t } = useTranslation();
  return (
    <SafeAreaView style={s.screen}>
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => navigation.goBack()}
          style={s.back}
        >
          <ChevronLeft color="#7137C8" />
        </Pressable>
        <Text style={s.title}>{title}</Text>
      </View>
      {loading ? (
        <ActivityIndicator
          accessibilityLabel={t("common.loading")}
          color="#7137C8"
        />
      ) : null}
      {error ? (
        <View style={s.card}>
          <Text style={s.copy}>{t("channelManagement.failed")}</Text>
          <Button label={t("common.retry")} onPress={retry} />
        </View>
      ) : null}
      {children}
    </SafeAreaView>
  );
}
function Identity({
  name,
  avatar,
  detail,
  onPress,
}: {
  name: string;
  avatar?: string;
  detail?: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={s.identity}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={s.avatar} />
      ) : (
        <View style={s.avatar}>
          <Text style={s.name}>{name.charAt(0).toUpperCase()}</Text>
        </View>
      )}
      <View style={s.flex}>
        <Text style={s.name}>{name}</Text>
        {detail ? <Text style={s.copy}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Each focus/account gets a generation. Async responses and confirmations must match it. */
function useManagement() {
  const { user } = useAuth(),
    route = useRoute(),
    { t } = useTranslation();
  const target =
      (route.params as { channelId?: string } | undefined)?.channelId ?? "",
    account = user?.id ?? "",
    scope = `${account}|${target}`,
    current = useRef(scope);
  current.current = scope;
  const focused = useRef(false);
  const generation = useRef(0),
    [snapshot, setSnapshot] = useState<{
      scope: string;
      data: ChannelDashboard;
    }>(),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false);
  const load = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    setError(false);
    try {
      const data = await loadChannelDashboard(account, target);
      if (!data) throw Error("Unavailable");
      if (current.current === scope && version === generation.current)
        setSnapshot({ scope, data });
    } catch {
      if (current.current === scope && version === generation.current) {
        setSnapshot(undefined);
        setError(true);
      }
    } finally {
      if (current.current === scope && version === generation.current)
        setLoading(false);
    }
  }, [account, target, scope]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setSnapshot(undefined);
      void load();
      const stop = subscribeChannelManagement(
        account,
        target,
        () => void load(),
      );
      return () => {
        focused.current = false;
        generation.current++;
        stop();
      };
    }, [load, account, target]),
  );
  const valid = () => focused.current && current.current === scope;
  return {
    account,
    target,
    scope,
    valid,
    data: snapshot?.scope === scope ? snapshot.data : undefined,
    loading,
    error,
    load,
    t,
  };
}

export function ChannelOwnerDashboardScreen() {
  const m = useManagement(),
    navigation = useNavigation<Navigation>(),
    { data, t } = m;
  return (
    <Frame
      title={t("channelMenu.dashboard")}
      loading={m.loading}
      error={m.error}
      retry={() => void m.load()}
    >
      {data ? (
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={
            <RefreshControl
              refreshing={m.loading}
              onRefresh={() => void m.load()}
            />
          }
        >
          <ChannelAvatar uri={data.channel.avatarImage} size={72}/>
          <Text style={s.title}>{data.channel.title}</Text>
          <View style={s.metrics}>
            {[
              ["members", data.members],
              ["posts", data.posts],
              ["requests", data.pending],
            ].map(([key, value]) => (
              <View key={key} style={s.metric}>
                <Text style={s.value}>{value}</Text>
                <Text style={s.copy}>{t(`channelManagement.${key}`)}</Text>
              </View>
            ))}
          </View>
          <View style={s.card}>
            <Text style={s.value}>{data.likes30 + data.comments30}</Text>
            <Text style={s.name}>{t("channelManagement.engagement")}</Text>
            <Text style={s.copy}>
              {t("channelManagement.engagementDetail", {
                likes: data.likes30,
                comments: data.comments30,
              })}
            </Text>
          </View>
          <Button
            label={t("channelsRepair.publish")}
            onPress={() =>
              navigation.navigate("ChannelComposer", { channelId: m.target })
            }
          />
          <Button
            label={t("channelManagement.review")}
            onPress={() =>
              navigation.navigate("ChannelRequests", { channelId: m.target })
            }
          />
          <Button
            label={t("channelManagement.members")}
            onPress={() =>
              navigation.navigate("ChannelMembers", { channelId: m.target })
            }
          />
          {data.isOwner ? (
            <Button
              label={t("channelManagement.edit")}
              onPress={() =>
                navigation.navigate("ChannelEdit", { channelId: m.target })
              }
            />
          ) : null}
        </ScrollView>
      ) : null}
    </Frame>
  );
}

export function ChannelRequestsScreen() {
  const m = useManagement(),
    navigation = useNavigation<Navigation>(),
    { t } = m;
  const [page, setPage] = useState<{
      scope: string;
      items: ManagedRequest[];
      next?: RequestCursor;
    }>(),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    revision = useRef(0),
    pending = useRef(false);
  const load = useCallback(
    async (more = false) => {
      if (pending.current) return;
      pending.current = true;
      const version = revision.current;
      setBusy(true);
      setFailed(false);
      try {
        const result = await loadChannelRequests(
          m.account,
          m.target,
          more ? page?.next : undefined,
        );
        if (m.valid() && version === revision.current)
          setPage((old) => ({
            scope: m.scope,
            items: more
              ? [
                  ...(old?.scope === m.scope ? old.items : []),
                  ...result.items.filter(
                    (row) =>
                      !old?.items.some((previous) => previous.id === row.id),
                  ),
                ]
              : result.items,
            next: result.next,
          }));
      } catch {
        if (m.valid()) setFailed(true);
      } finally {
        pending.current = false;
        if (m.valid()) setBusy(false);
      }
    },
    [m.account, m.target, m.scope, page?.next],
  );
  useFocusEffect(
    useCallback(() => {
      revision.current++;
      setPage(undefined);
      pending.current = false;
      void load();
      const stop = subscribeChannelManagement(
        m.account,
        m.target,
        () => void load(),
      );
      return () => {
        revision.current++;
        stop();
      };
    }, [m.account, m.target, m.scope]),
  );
  const resolve = (row: ManagedRequest, approve: boolean) =>
    Alert.alert(
      t(approve ? "channelManagement.approve" : "channelManagement.reject"),
      row.name,
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t(
            approve ? "channelManagement.approve" : "channelManagement.reject",
          ),
          style: approve ? "default" : "destructive",
          onPress: () => {
            if (!m.valid() || pending.current) return;
            pending.current = true;
            setBusy(true);
            void reviewChannelRequest(m.account, m.target, row.id, approve)
              .then(() => {
                if (m.valid())
                  setPage((old) =>
                    old
                      ? {
                          ...old,
                          items: old.items.filter((item) => item.id !== row.id),
                        }
                      : old,
                  );
              })
              .catch(() => {
                if (m.valid())
                  Alert.alert(
                    t("common.error"),
                    t("channelManagement.actionFailed"),
                  );
              })
              .finally(() => {
                pending.current = false;
                if (m.valid()) {
                  setBusy(false);
                  void load();
                  void m.load();
                }
              });
          },
        },
      ],
    );
  const items = page?.scope === m.scope && m.data ? page.items : [];
  return (
    <Frame
      title={t("channelManagement.review")}
      loading={m.loading || busy}
      error={m.error || failed}
      retry={() => {
        void m.load();
        void load();
      }}
    >
      {m.data ? (
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={
            <RefreshControl refreshing={busy} onRefresh={() => void load()} />
          }
        >
          {items.map((row) => (
            <View key={row.id} style={s.card}>
              <Identity
                name={row.name || t("channelManagement.member")}
                avatar={row.avatar}
                onPress={() =>
                  navigation.navigate("UserProfile", { userId: row.userId })
                }
              />
              {row.reason ? <Text style={s.copy}>{row.reason}</Text> : null}
              <View style={s.metrics}>
                <Button
                  label={t("channelManagement.reject")}
                  onPress={() => resolve(row, false)}
                  disabled={busy}
                />
                <Button
                  label={t("channelManagement.approve")}
                  onPress={() => resolve(row, true)}
                  disabled={busy}
                />
              </View>
            </View>
          ))}
          {!busy && !failed && page?.scope === m.scope && !items.length ? (
            <Text style={s.copy}>{t("channelManagement.noRequests")}</Text>
          ) : null}
          {page?.scope === m.scope && page.next ? (
            <Button
              label={t("channelManagement.more")}
              onPress={() => void load(true)}
              disabled={busy}
            />
          ) : null}
        </ScrollView>
      ) : null}
    </Frame>
  );
}

export function ChannelMembersScreen() {
  const m = useManagement(),
    navigation = useNavigation<Navigation>(),
    { t } = m;
  const [search, setSearch] = useState(""),
    [page, setPage] = useState<{
      scope: string;
      search: string;
      items: ManagedMember[];
      next?: MemberCursor;
    }>(),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    version = useRef(0),
    mutation = useRef(false);
  const load = useCallback(
    async (more = false) => {
      const request = ++version.current;
      setBusy(true);
      setFailed(false);
      try {
        const result = await loadChannelMembers(
          m.account,
          m.target,
          search,
          more ? page?.next : undefined,
        );
        if (m.valid() && request === version.current)
          setPage((old) => ({
            scope: m.scope,
            search,
            items: more
              ? [
                  ...(old?.scope === m.scope ? old.items : []),
                  ...result.items.filter(
                    (row) =>
                      !old?.items.some(
                        (previous) => previous.userId === row.userId,
                      ),
                  ),
                ]
              : result.items,
            next: result.next,
          }));
      } catch {
        if (m.valid() && request === version.current) setFailed(true);
      } finally {
        if (m.valid() && request === version.current) setBusy(false);
      }
    },
    [m.account, m.target, m.scope, search, page?.next],
  );
  useFocusEffect(
    useCallback(() => {
      setPage(undefined);
      const timer = setTimeout(() => void load(), 250);
      const stop = subscribeChannelManagement(
        m.account,
        m.target,
        () => void load(),
      );
      return () => {
        clearTimeout(timer);
        version.current++;
        stop();
      };
    }, [m.account, m.target, m.scope, search]),
  );
  const change = (row: ManagedMember) => {
    const enabled = row.role !== "moderator";
    Alert.alert(
      t(enabled ? "channelManagement.promote" : "channelManagement.demote"),
      row.name,
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.confirm"),
          onPress: () => {
            if (!m.valid() || mutation.current) return;
            mutation.current = true;
            setBusy(true);
            void setChannelModerator(m.account, m.target, row.userId, enabled)
              .catch(() => {
                if (m.valid()) setFailed(true);
              })
              .finally(() => {
                mutation.current = false;
                if (m.valid()) {
                  setBusy(false);
                  void load();
                }
              });
          },
        },
      ],
    );
  };
  const items =
    page?.scope === m.scope && page.search === search && m.data
      ? page.items
      : [];
  return (
    <Frame
      title={t("channelManagement.members")}
      loading={m.loading || busy}
      error={m.error || failed}
      retry={() => {
        void m.load();
        void load();
      }}
    >
      {m.data ? (
        <>
          <TextInput
            style={s.input}
            value={search}
            onChangeText={setSearch}
            maxLength={100}
            placeholder={t("channelManagement.search")}
            accessibilityLabel={t("channelManagement.search")}
          />
          <ScrollView contentContainerStyle={s.content}>
            {items.map((row) => (
              <View style={s.card} key={row.userId}>
                <Identity
                  name={row.name || t("channelManagement.member")}
                  avatar={row.avatar}
                  detail={[row.handle, t(`channelManagement.${row.role}`)]
                    .filter(Boolean)
                    .join(" · ")}
                  onPress={() =>
                    navigation.navigate("UserProfile", { userId: row.userId })
                  }
                />
                {m.data?.isOwner && row.role !== "owner" ? (
                  <Button
                    label={t(
                      row.role === "moderator"
                        ? "channelManagement.demote"
                        : "channelManagement.promote",
                    )}
                    disabled={busy}
                    onPress={() => change(row)}
                  />
                ) : null}
              </View>
            ))}
            {!busy && !failed && page?.search === search && !items.length ? (
              <Text style={s.copy}>{t("channelManagement.noMembers")}</Text>
            ) : null}
            {page?.scope === m.scope && page.search === search && page.next ? (
              <Button
                label={t("channelManagement.more")}
                disabled={busy}
                onPress={() => void load(true)}
              />
            ) : null}
          </ScrollView>
        </>
      ) : null}
    </Frame>
  );
}

export function ChannelEditScreen() {
  const [photo,setPhoto]=useState<{scope:string;value:ChannelPhotoSelection|null}>();
  const [photoSelecting,setPhotoSelecting]=useState(false);
  const m = useManagement(),
    { t } = m;
  const [draft, setDraft] = useState<{
      scope: string;
      info: ChannelInformation;
    }>(),
    [saving, setSaving] = useState(false),
    busy = useRef(false);
  const navigation = useNavigation<Navigation>();
  const info = draft?.scope === m.scope ? draft.info : m.data?.channel;
  const set = (key: keyof ChannelInformation, value: string | boolean) => {
    if (info) setDraft({ scope: m.scope, info: { ...info, [key]: value } });
  };
  const save = async () => {
    if (!info || !m.data?.isOwner || busy.current || photoSelecting) return;
    const handle = info.handle.trim().replace(/^@/, "").toLowerCase();
    if (
      !info.title.trim() ||
      !info.category.trim() ||
      !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(handle)
    ) {
      Alert.alert(t("common.error"), t("channelManagement.invalid"));
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      const { id, ...changes } = info;
      await updateChannelInformation(m.account, m.target, {
        ...changes,
        handle,
      });
      if(photo?.scope===m.scope)await setChannelProfilePhoto(m.account,m.target,photo.value);
      if (m.valid()) navigation.goBack();
    } catch {
      if (m.valid())
        Alert.alert(t("common.error"), t("channelManagement.saveFailed"));
    } finally {
      busy.current = false;
      if (m.valid()) setSaving(false);
    }
  };
  return (
    <Frame
      title={t("channelManagement.edit")}
      loading={m.loading}
      error={m.error}
      retry={() => void m.load()}
    >
      {m.data?.isOwner && info ? (
        <KeyboardAvoidingView
          style={s.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}
          >
            <ChannelPhotoPicker key={m.scope} account={m.account} existing={info.avatarImage} value={photo?.scope===m.scope?photo.value:undefined} disabled={saving} onBusyChange={setPhotoSelecting} onChange={value=>setPhoto({scope:m.scope,value})}/>
            {(["title", "handle", "description", "category"] as const).map(
              (key) => (
                <View key={key}>
                  <Text style={s.name}>{t(`channelManagement.${key}`)}</Text>
                  <TextInput
                    editable={!saving}
                    accessibilityLabel={t(`channelManagement.${key}`)}
                    style={s.input}
                    multiline={key === "description"}
                    autoCapitalize={key === "handle" ? "none" : "sentences"}
                    maxLength={
                      key === "description"
                        ? 2000
                        : key === "title"
                          ? 100
                          : key === "category"
                            ? 80
                            : 65
                    }
                    value={info[key]}
                    onChangeText={(value) => set(key, value)}
                  />
                </View>
              ),
            )}
            <Text style={s.name}>{t("channelManagement.visibility")}</Text>
            <View style={s.metrics}>
              {(["open", "approval", "private"] as const).map((value) => (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: info.visibility === value,
                    disabled: saving,
                  }}
                  disabled={saving}
                  onPress={() => {
                    setDraft({
                      scope: m.scope,
                      info: {
                        ...info,
                        visibility: value,
                        requiresApproval:
                          value === "approval" || info.requiresApproval,
                      },
                    });
                  }}
                  style={[
                    s.button,
                    info.visibility !== value && { backgroundColor: "#9E82BC" },
                  ]}
                >
                  <Text style={s.buttonText}>
                    {t(`channelManagement.${value}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
            {(
              [
                "requiresApproval",
                "commentsEnabled",
                "reactionsEnabled",
              ] as const
            ).map((key) => (
              <View key={key} style={s.setting}>
                <Text style={[s.name, s.flex]}>
                  {t(`channelManagement.${key}`)}
                </Text>
                <Switch
                  accessibilityLabel={t(`channelManagement.${key}`)}
                  disabled={
                    saving ||
                    (key === "requiresApproval" &&
                      info.visibility === "approval")
                  }
                  trackColor={{ true: "#7137C8" }}
                  value={info[key]}
                  onValueChange={(value) => set(key, value)}
                />
              </View>
            ))}
            <Button
              label={t(saving ? "common.sending" : "common.save")}
              disabled={saving||photoSelecting}
              onPress={() => void save()}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      ) : !m.loading && !m.error ? (
        <Text style={s.copy}>{t("channelMenu.unavailable")}</Text>
      ) : null}
    </Frame>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F0EB" },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 12 },
  back: { padding: 10, backgroundColor: "#EDE5F7", borderRadius: 16 },
  title: { fontSize: 22, fontWeight: "700", color: "#292136", flexShrink: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  card: { padding: 16, gap: 10, borderRadius: 20, backgroundColor: "#FFFCF9" },
  metrics: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  metric: {
    flex: 1,
    minWidth: 85,
    padding: 12,
    borderRadius: 16,
    backgroundColor: "#EDE5F7",
  },
  value: { fontSize: 25, fontWeight: "700", color: "#7137C8" },
  copy: { fontSize: 14, color: "#655D70", lineHeight: 21 },
  name: { fontSize: 16, fontWeight: "600", color: "#292136", flexShrink: 1 },
  button: {
    padding: 13,
    borderRadius: 14,
    backgroundColor: "#7137C8",
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
    flexShrink: 1,
  },
  identity: { flexDirection: "row", gap: 12, alignItems: "center" },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#EDE5F7",
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    padding: 14,
    marginVertical: 8,
    marginHorizontal: 2,
    borderWidth: 1,
    borderColor: "#DCD1E6",
    borderRadius: 14,
    backgroundColor: "#FFFCF9",
    fontSize: 16,
    color: "#292136",
  },
  setting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
});
