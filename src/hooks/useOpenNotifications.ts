import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useRef } from "react";
import type { RootStackParamList } from "../navigation";
import { NotificationNavigationGate } from "../utils/notificationRequests";

export function useOpenNotifications() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gate = useRef(new NotificationNavigationGate()).current;
  useFocusEffect(useCallback(() => { gate.reset(); }, [gate]));
  return useCallback(() => gate.open(() => navigation.navigate("Notifications")), [gate, navigation]);
}
