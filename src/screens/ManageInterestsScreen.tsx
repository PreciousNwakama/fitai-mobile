import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react-native";
import { AppScreen } from "../components/AppScreen";
import { useAuth } from "../data/auth";
import { loadCategoryInterests, removeCategoryInterest, type InterestCategory } from "../services/PostInteractionService";
import { chatT } from "../utils/chatLocalization";
import { interestCategoryLabel } from "../utils/feedExplanation";

export function ManageInterestsScreen() {
  useTranslation();
  const navigation = useNavigation();
  const { user } = useAuth();
  const owner = useRef(user?.id); owner.current = user?.id;
  const epoch = useRef(0), removal = useRef<InterestCategory | null>(null);
  const [interests, setInterests] = useState<InterestCategory[] | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<InterestCategory | null>(null);
  const reload = useCallback(async () => {
    const ticket = ++epoch.current;
    setInterests(null); setError(false); setBusy(null);
    try {
      if (!user?.id) throw new Error("Sign in required");
      const loaded = await loadCategoryInterests(user.id);
      if (ticket === epoch.current) setInterests(loaded);
    } catch { if (ticket === epoch.current) setError(true); }
  }, [user?.id]);
  useFocusEffect(useCallback(() => { void reload(); return () => { epoch.current++; }; }, [reload]));
  const confirmRemoval = (category: InterestCategory) => {
    const userId = user?.id, ticket = epoch.current;
    if (!userId || removal.current) return;
    Alert.alert(chatT("interestRemove"), chatT("interestRemoveConfirm", { category: interestCategoryLabel(category) }), [
      { text: chatT("cancel"), style: "cancel" },
      { text: chatT("interestRemove"), style: "destructive", onPress: () => {
        if (owner.current !== userId || ticket !== epoch.current || removal.current) return;
        removal.current = category; setBusy(category); setError(false);
        void removeCategoryInterest(userId, category).then(() => {
          if (ticket === epoch.current) setInterests(current => current?.filter(item => item !== category) ?? null);
        }).catch(() => { if (ticket === epoch.current) setError(true); }).finally(() => {
          removal.current = null;
          if (ticket === epoch.current) setBusy(null);
        });
      } }
    ]);
  };
  return <AppScreen contentStyle={{ backgroundColor: "#FCFAFD", padding: 20 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={chatT("back")} onPress={() => navigation.goBack()} style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}><ChevronLeft color="#6B38D4" size={26} /></Pressable>
      <Text style={{ flex: 1, fontSize: 23, fontWeight: "800", color: "#1A1A2E" }}>{chatT("manageInterests")}</Text>
    </View>
    <Text style={{ color: "#494454", fontSize: 15, lineHeight: 23, marginVertical: 18 }}>{chatT("interestsHelp")}</Text>
    {interests === null && !error ? <ActivityIndicator accessibilityLabel={chatT("loading")} color="#6B38D4" /> : null}
    {error ? <View accessibilityLiveRegion="polite" style={{ gap: 8, marginBottom: 14 }}><Text style={{ color: "#A72E4D" }}>{chatT("interestsError")}</Text><Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => void reload()} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: "#6B38D4" }}>{chatT("retry")}</Text></Pressable></View> : null}
    {interests?.length === 0 ? <Text style={{ color: "#494454", lineHeight: 23 }}>{chatT("interestsEmpty")}</Text> : null}
    {interests?.map(category => <View key={category} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#E7E1E8" }}>
      <Text style={{ flex: 1, color: "#1A1A2E", fontSize: 17, fontWeight: "700" }}>{interestCategoryLabel(category)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${chatT("interestRemove")}: ${interestCategoryLabel(category)}`} disabled={Boolean(busy)} onPress={() => confirmRemoval(category)} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8 }}>
        {busy === category ? <ActivityIndicator color="#6B38D4" /> : <Text style={{ color: "#6B38D4", fontWeight: "700" }}>{chatT("interestRemove")}</Text>}
      </Pressable>
    </View>)}
  </AppScreen>;
}
