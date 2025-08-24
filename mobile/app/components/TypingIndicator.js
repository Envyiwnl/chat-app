import { Text, View, StyleSheet } from "react-native";

export default function TypingIndicator({ visible }) {
  if (!visible) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.text}>typing…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: 4 },
  text: { fontSize: 12, color: "#666" },
});
