import { Image, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { styles } from "../styles";

export function Header({ name, avatar }: { name: string; avatar: string }) {
  return (
    <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
      <View style={styles.greetingRow}>
        <Image source={{ uri: avatar }} style={styles.avatar} />
        <View style={styles.greetingCopy}>
          <Text style={styles.greeting}>Good Morning,</Text>
          <Text style={styles.greetingName}>{name}!</Text>
          <Text style={styles.date}>{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(new Date())}</Text>
        </View>
      </View>
    </Animated.View>
  );
}
