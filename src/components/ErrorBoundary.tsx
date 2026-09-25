import { Component, type ErrorInfo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  error?: Error;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Peefit] React render error", error, errorInfo.componentStack);
  }

  reset = () => {
    this.setState({ error: undefined });
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>Peefit</Text>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>{this.state.error.message || "The app hit an unexpected screen error."}</Text>
          <Pressable accessibilityRole="button" onPress={this.reset} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonText}>Try Again</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#0a0a1a"
  },
  card: {
    width: "100%",
    maxWidth: 420,
    gap: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  eyebrow: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
    textTransform: "uppercase"
  },
  title: {
    color: "#e7e0ee",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  message: {
    color: "rgba(203,195,215,0.78)",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  button: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    borderRadius: 999,
    backgroundColor: "#6c3ce1"
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.99 }]
  }
});
