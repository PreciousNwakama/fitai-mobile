import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { ComponentProps } from "react";

import type { RootStackParamList } from "../../navigation";
import { FloatingAIChatButton } from "../design-system";

export function FloatingAIButton({ style }: { style?: ComponentProps<typeof FloatingAIChatButton>["style"] }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return <FloatingAIChatButton onPress={() => navigation.navigate("AIChat")} style={style} />;
}
