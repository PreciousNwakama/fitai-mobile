import { useNavigation } from "@react-navigation/native";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
export function DeferredHubFeatureScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  return <SafeAreaView style={{flex:1,backgroundColor:"#F5F0EB",padding:20}}>
    <Pressable accessibilityRole="button" onPress={() => { if (navigation.canGoBack()) navigation.goBack(); else navigation.navigate("Main", {screen:"Community"}); }} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6B38D4"}}>{t("common.back")}</Text></Pressable>
    <View style={{padding:20,borderRadius:20,backgroundColor:"#EEE5FA",gap:12}}><Text accessibilityRole="header" style={{fontSize:24,fontWeight:"700",color:"#1A1A2E"}}>{t("hubRelease.title")}</Text><Text style={{color:"#494454",fontSize:16}}>{t("hubRelease.deferred")}</Text></View>
  </SafeAreaView>;
}
