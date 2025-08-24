import { View, Text, StyleSheet } from "react-native";

export default function MessageBubble({ mine, body, status }) {
  const ticks = status === "read" ? "✓✓" : status === "delivered" ? "✓✓" : "✓";
  const tickStyle = [
    styles.ticks,
    status === "read" ? { color: "#1e90ff" } : null,
  ];
  return (
    <View style={[styles.wrap, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <Text style={styles.text}>{body}</Text>
        {mine && <Text style={tickStyle}>{ticks}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, paddingVertical: 4 },
  left: { alignItems: "flex-start" },
  right: { alignItems: "flex-end" },
  bubble: { maxWidth: "80%", padding: 10, borderRadius: 12 },
  mine: { backgroundColor: "#d6f5d6" },
  theirs: { backgroundColor: "#d9d9d9" },
  text: { fontSize: 16 },
  ticks: { fontSize: 12, textAlign: "right", marginTop: 4 },
});
