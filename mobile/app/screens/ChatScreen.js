import React from "react";
import {
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import api from "../../api/Client";
import { getSocket } from "../../utils/socket";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MessageBubble from "../components/MessageBubble";
import TypingIndicator from "../components/TypingIndicator";

export default function ChatScreen({ route }) {
  const { userId: otherId } = route.params;

  const [me, setMe] = React.useState(null);
  const [conversationId, setConversationId] = React.useState(null);
  const [messages, setMessages] = React.useState([]);
  const [text, setText] = React.useState("");
  const [typing, setTyping] = React.useState(false);
  const [otherPresence, setOtherPresence] = React.useState({
    online: false,
    lastSeen: null,
  });

  const typingTimeout = React.useRef(null);
  const socketRef = React.useRef(null);
  const conversationIdRef = React.useRef(null);

  const formatAgo = (iso) => {
    if (!iso) return "a while ago";
    const diff = Math.max(0, Date.now() - new Date(iso).getTime());
    const m = Math.floor(diff / 60000);
    const h = Math.floor(m / 60);
    if (m < 1) return "just now";
    if (m < 60) return `${m} min ago`;
    if (h < 24) return `${h} hr ago`;
    const d = Math.floor(h / 24);
    return `${d} day${d > 1 ? "s" : ""} ago`;
  };

  React.useEffect(() => {
    let mounted = true;

    (async () => {
      const meStr = await AsyncStorage.getItem("user");
      if (!meStr) return;
      const meObj = JSON.parse(meStr);
      if (!mounted) return;
      setMe(meObj);

      const { data } = await api.get(`/conversations/with/${otherId}`);
      const payload = Array.isArray(data)
        ? { conversationId: data[0]?.conversationId ?? null, messages: data }
        : data;

      if (!mounted) return;
      setConversationId(payload.conversationId || null);
      setMessages(Array.isArray(payload.messages) ? payload.messages : []);

      try {
        const resUsers = await api.get("/users");
        const other = (resUsers.data || []).find(
          (u) => String(u.id) === String(otherId)
        );
        if (other && mounted) {
          setOtherPresence({
            online: !!other.online,
            lastSeen: other.lastSeen || null,
          });
        }
      } catch {
        // ignore
      }

      const socket = await getSocket();
      socketRef.current = socket;
      socket.on("connect", () => {
        const cid = conversationIdRef.current;
        if (cid) {
          socket.emit("conversation:join", { conversationId: cid });
          console.log("[socket] rejoined room after connect", cid);
        }
      });

      if (payload.conversationId) {
        socket.emit("conversation:join", {
          conversationId: payload.conversationId,
        });
      }

      const onNew = (m) => {
        // if first live message reveals convo id, capture & join directly
        if (!conversationId && m.conversationId) {
          setConversationId(m.conversationId);
          socketRef.current?.emit("conversation:join", {
            conversationId: m.conversationId,
          });
        }

        const cidNow =
          conversationIdRef.current || conversationId || m.conversationId;
        if (String(m.conversationId) !== String(cidNow)) return;

        setMessages((prev) => {
          const list = Array.isArray(prev) ? prev : [];

          if (m.clientId) {
            const idx = list.findIndex(
              (x) => x.clientId === m.clientId || x.id === m.clientId
            );
            if (idx !== -1) {
              const updated = [...list];
              updated[idx] = {
                ...updated[idx],
                ...m,
                id: m.id,
                clientId: m.clientId,
              };
              return updated;
            }
          }

          
          if (list.some((x) => String(x.id) === String(m.id))) return list;

          const nearIdx = list.findIndex(
            (x) =>
              String(x.sender) === String(m.sender) &&
              x.body === m.body &&
              Math.abs(
                new Date(m.createdAt) - new Date(x.createdAt || Date.now())
              ) < 4000
          );
          if (nearIdx !== -1) {
            const updated = [...list];
            updated[nearIdx] = { ...updated[nearIdx], ...m, id: m.id };
            return updated;
          }

          return [...list, m];
        });
      };

      const onTypingStart = ({ userId }) => {
        if (String(userId) === String(otherId)) setTyping(true);
      };

      const onTypingStop = ({ userId }) => {
        if (String(userId) === String(otherId)) setTyping(false);
      };

      const onDelivered = ({ conversationId: cid, messageId }) => {
        const expected = payload.conversationId || cid;
        if (cid !== expected) return;
        setMessages((prev) =>
          (Array.isArray(prev) ? prev : []).map((m) =>
            m.id === messageId ? { ...m, status: "delivered" } : m
          )
        );
      };

      const onRead = ({ conversationId: cid, messageIds }) => {
        const expected = payload.conversationId || cid;
        if (cid !== expected) return;
        setMessages((prev) =>
          (Array.isArray(prev) ? prev : []).map((m) =>
            messageIds.includes(m.id)
              ? { ...m, status: "read", readAt: new Date().toISOString() }
              : m
          )
        );
      };

      const onUserOnline = ({ userId }) => {
        if (String(userId) === String(otherId)) {
          setOtherPresence((p) => ({ ...p, online: true }));
        }
      };

      const onUserOffline = ({ userId, lastSeen }) => {
        if (String(userId) === String(otherId)) {
          setOtherPresence({
            online: false,
            lastSeen: lastSeen || new Date().toISOString(),
          });
        }
      };

      socket.on("message:new", onNew);
      socket.on("typing:start", onTypingStart);
      socket.on("typing:stop", onTypingStop);
      socket.on("message:delivered", onDelivered);
      socket.on("message:read", onRead);
      socket.on("user:online", onUserOnline);
      socket.on("user:offline", onUserOffline);
    })();

    return () => {
      mounted = false;
      const s = socketRef.current;
      if (s) {
        s.off("connect");
        s.off("message:new");
        s.off("typing:start");
        s.off("typing:stop");
        s.off("message:delivered");
        s.off("message:read");
        s.off("user:online");
        s.off("user:offline");
      }
    };
  }, [otherId]);

  React.useEffect(() => {
    if (!conversationId || !Array.isArray(messages) || !socketRef.current)
      return;

    const unread = messages.filter(
      (m) => String(m.sender) === String(otherId) && m.status !== "read"
    );

    if (unread.length) {
      socketRef.current.emit("message:read", {
        conversationId,
        messageIds: unread.map((m) => m.id),
      });
    }
  }, [messages, conversationId, otherId]);

  React.useEffect(() => {
    conversationIdRef.current = conversationId;
    if (!conversationId || !socketRef.current) return;
    socketRef.current.emit("conversation:join", { conversationId });
  }, [conversationId]);

  if (!me)
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text>Loading chat…</Text>
      </View>
    );

  const send = async () => {
    if (!text.trim() || !socketRef.current) return;
    const clientId = Math.random().toString(36).slice(2);
    const mine = {
      id: clientId,
      clientId,
      sender: String(me.id),
      receiver: String(otherId),
      body: text,
      status: "sent",
      conversationId,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, mine]);
    socketRef.current.emit("message:send", { to: otherId, text, clientId });
    setText("");
  };

  const onTypingChange = (t) => {
    setText(t);
    const cid = conversationIdRef.current;
    if (!socketRef.current || !cid) return;
    socketRef.current.emit("typing:start", { conversationId: cid });
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socketRef.current.emit("typing:stop", { conversationId: cid });
    }, 900);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ alignItems: "center", paddingVertical: 6 }}>
        <Text style={{ color: "#666", fontSize: 12 }}>
          {otherPresence.online
            ? "Online"
            : `Last seen ${formatAgo(otherPresence.lastSeen)}`}
        </Text>
      </View>

      <FlatList
        data={Array.isArray(messages) ? messages : []}
        keyExtractor={(item, idx) => item.id ?? String(idx)}
        renderItem={({ item }) => {
          const mine = String(item.sender) === String(me.id);
          return (
            <MessageBubble mine={mine} body={item.body} status={item.status} />
          );
        }}
      />

      <TypingIndicator visible={typing} />

      <View style={{ flexDirection: "row", padding: 8, gap: 8 }}>
        <TextInput
          value={text}
          onChangeText={onTypingChange}
          placeholder="Message"
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: "#ccc",
            borderRadius: 20,
            paddingHorizontal: 12,
          }}
        />
        <Button title="Send" onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}
