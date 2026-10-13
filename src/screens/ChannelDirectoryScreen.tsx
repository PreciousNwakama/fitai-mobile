import { useCallback, useRef, useState } from "react";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../data/auth";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, Plus, Search } from "lucide-react-native";
import {
  loadChannelDirectory,
  type DirectoryChannel,
  type DirectoryCursor,
} from "../services/ChannelDirectoryService";
import { subscribeChannelManagement } from "../services/ChannelManagementService";

export function ChannelDirectoryScreen() {
  const { user } = useAuth(),
    { t } = useTranslation(),
    navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>(),
    route = useRoute();
  const account = user?.id ?? "",
    [mode, setMode] = useState<"mine" | "discover">(
      (route.params as { focusSearch?: boolean } | undefined)?.focusSearch
        ? "discover"
        : "mine",
    ),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("");
  const scope = `${account}|${mode}|${search}|${category}`,
    current = useRef(scope);
  current.current = scope;
  const revision = useRef(0),
    [snapshot, setSnapshot] = useState<{
      scope: string;
      items: DirectoryChannel[];
      categories: string[];
      next?: DirectoryCursor;
    }>(),
    [loading, setLoading] = useState(true),
    [failed, setFailed] = useState(false),
    pending = useRef(false);
  const load = useCallback(
    async (more = false) => {
      if (more && pending.current) return;
      const version = ++revision.current;
      pending.current = true;
      setLoading(true);
      setFailed(false);
      try {
        const page = await loadChannelDirectory(
          account,
          mode,
          search,
          category,
          more ? snapshot?.next : undefined,
        );
        if (current.current === scope && version === revision.current)
          setSnapshot((old) => ({
            scope,
            items: more
              ? [
                  ...(old?.scope === scope ? old.items : []),
                  ...page.items.filter(
                    (row) => !old?.items.some((item) => item.id === row.id),
                  ),
                ]
              : page.items,
            categories: page.categories,
            next: page.next,
          }));
      } catch {
        if (current.current === scope && version === revision.current)
          setFailed(true);
      } finally {
        if (current.current === scope && version === revision.current) {
          pending.current = false;
          setLoading(false);
        }
      }
    },
    [account, mode, search, category, scope, snapshot?.next],
  );
  useFocusEffect(
    useCallback(() => {
      setSnapshot(undefined);
      pending.current = false;
      const timer = setTimeout(() => void load(), 200);
      const stop = subscribeChannelManagement(
        account,
        undefined,
        () => void load(),
      );
      return () => {
        clearTimeout(timer);
        revision.current++;
        stop();
      };
    }, [account, mode, search, category, scope]),
  );
  const page = snapshot?.scope === scope ? snapshot : undefined;
  return (
    <SafeAreaView style={s.screen}>
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() =>
            navigation.canGoBack()
              ? navigation.goBack()
              : navigation.navigate("Main", { screen: "Community" })
          }
          style={s.icon}
        >
          <ChevronLeft color="#7137C8" />
        </Pressable>
        <Text style={s.title}>{t("channelDirectory.title")}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("channelDirectory.create")}
          onPress={() => navigation.navigate("CreateChannel")}
          style={s.icon}
        >
          <Plus color="#7137C8" />
        </Pressable>
      </View>
      <View style={s.search}>
        <Search color="#766B82" size={19} />
        <TextInput
          style={s.searchInput}
          autoFocus={Boolean(
            (route.params as { focusSearch?: boolean } | undefined)
              ?.focusSearch,
          )}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          maxLength={100}
          accessibilityLabel={t("channelDirectory.search")}
          placeholder={t("channelDirectory.search")}
        />
      </View>
      <View style={s.tabs}>
        {(["mine", "discover"] as const).map((value) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === value }}
            key={value}
            onPress={() => {
              setMode(value);
              setCategory("");
            }}
            style={[s.tab, mode === value && s.selected]}
          >
            <Text style={[s.text, mode === value && s.white]}>
              {t(`channelDirectory.${value}`)}
            </Text>
          </Pressable>
        ))}
      </View>
      <ScrollView
        horizontal
        style={s.filters}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
        showsHorizontalScrollIndicator={false}
      >
        {["", ...(page?.categories ?? [])].map((value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: category === value }}
            onPress={() => setCategory(value)}
            style={[s.filter, category === value && s.selected]}
          >
            <Text style={[s.text, category === value && s.white]}>
              {value || t("channelDirectory.all")}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {failed ? (
        <View style={s.error}>
          <Text style={s.text}>{t("channelDirectory.failed")}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void load()}
            style={s.tab}
          >
            <Text style={s.text}>{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : null}
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={page?.items ?? []}
        keyExtractor={(row) => row.id}
        refreshing={loading}
        onRefresh={() => void load()}
        contentContainerStyle={s.list}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate("ChannelDetail", { channelId: item.id })
            }
            style={s.row}
          >
            {item.avatar ? (
              <Image source={{ uri: item.avatar }} style={s.avatar} />
            ) : (
              <View style={s.avatar}>
                <Text style={s.title}>{item.title.slice(0, 1)}</Text>
              </View>
            )}
            <View style={s.copy}>
              <Text style={s.name}>{item.title}</Text>
              <Text style={s.text}>{item.handle}</Text>
              <Text style={s.text}>
                {item.category} ·{" "}
                {t("channelDirectory.memberCount", { count: item.members })}
              </Text>
              <Text style={s.status}>
                {t(
                  item.status === "available"
                    ? `channelManagement.${item.requiresApproval ? "approval" : item.visibility}`
                    : item.status === "pending"
                      ? "channelMenu.pending"
                      : item.status === "joined"
                        ? "channelMenu.joined"
                        : `channelManagement.${item.status}`,
                )}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && !failed ? (
            <Text style={s.empty}>{t("channelDirectory.empty")}</Text>
          ) : null
        }
        ListFooterComponent={
          loading ? (
            <ActivityIndicator
              color="#7137C8"
              accessibilityLabel={t("common.loading")}
            />
          ) : page?.next ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void load(true)}
              style={s.tab}
            >
              <Text style={s.text}>{t("channelManagement.more")}</Text>
            </Pressable>
          ) : null
        }
      />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F0EB" },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: "700", color: "#292136", flexShrink: 1 },
  icon: { padding: 12, backgroundColor: "#EDE5F7", borderRadius: 16 },
  search: {
    marginHorizontal: 16,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    backgroundColor: "#FFFCF9",
    gap: 10,
  },
  searchInput: { flex: 1, minHeight: 48, fontSize: 16, color: "#292136" },
  tabs: { flexDirection: "row", padding: 16, gap: 8 },
  tab: { padding: 14, borderRadius: 16, backgroundColor: "#EDE5F7" },
  selected: { backgroundColor: "#7137C8" },
  white: { color: "white" },
  text: { fontSize: 14, color: "#655D70", lineHeight: 21 },
  filters: { flexGrow: 0 },
  filter: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "#EDE5F7",
  },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  row: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    backgroundColor: "#FFFCF9",
    borderRadius: 18,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EDE5F7",
    justifyContent: "center",
    alignItems: "center",
  },
  copy: { flex: 1, gap: 4 },
  name: { fontSize: 16, fontWeight: "600", color: "#292136" },
  status: { color: "#7137C8", fontSize: 13, fontWeight: "600" },
  error: { padding: 16, gap: 8 },
  empty: { padding: 24, fontSize: 16, color: "#655D70" },
});
