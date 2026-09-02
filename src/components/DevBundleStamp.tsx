import { StyleSheet, Text, View } from "react-native";

export function DevBundleStamp() {
  if (!__DEV__) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.container}>
      <Text style={styles.text}>DEV BUNDLE 2026-08-21 C</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 34,
    left: 10,
    zIndex: 999999,
    borderRadius: 999,
    backgroundColor: "rgba(10, 30, 61, 0.78)",
    paddingHorizontal: 9,
    paddingVertical: 4
  },
  text: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.4
  }
});
