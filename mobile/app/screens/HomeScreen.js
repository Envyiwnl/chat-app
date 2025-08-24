import React from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from "react-native";
import api from "../../api/Client";
import { AuthContext } from "../../context/AuthContext";

function formatAgo(iso) {
  if (!iso) return 'a while ago';
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(diff / 60000), h = Math.floor(m/60);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h/24);
  return `${d} day${d>1?'s':''} ago`;
}

export default function HomeScreen({ navigation }) {
  const { logout } = React.useContext(AuthContext);
  const [users, setUsers] = React.useState([]);
  const [refreshing, setRefreshing] = React.useState(false);

  const load = async () => {
    const { data } = await api.get("/users");
    setUsers(data);
  };

  React.useEffect(() => {
    load();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={styles.title}>Users</Text>
        <Text style={styles.link} onPress={logout}>
          Logout
        </Text>
      </View>
      <FlatList
        data={users}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={load} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() =>
              navigation.navigate("Chat", { userId: item.id, name: item.name })
            }
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: item.online ? "#2ecc71" : "#bdc3c7" },
              ]}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.sub}>{item.username}</Text>
              <Text style={styles.sub}>
                {item.online
                  ? "Online"
                  : `Last seen ${formatAgo(item.lastSeen)}`}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 22, fontWeight: "700" },
  link: { color: "#2980b9" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  name: { fontWeight: "600" },
  sub: { color: "#777" },
});
