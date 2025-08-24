const { Server } = require("socket.io");
const { verifyToken } = require("../utils/jwt");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

const onlineUsers = new Map();

function serializeMessage(m) {
  return {
    id: m._id.toString(),
    conversationId: m.conversation.toString(),
    sender: m.sender.toString(),
    receiver: m.receiver.toString(),
    body: m.body,
    status: m.status,
    createdAt: m.createdAt,
    readAt: m.readAt || null,
  };
}

function initSocket(server) {
  const io = new Server(server, {
    cors: { origin: "*" },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Unauthorized, Access Denied"));
      const payload = verifyToken(token);
      socket.userId = payload.sub;
      next();
    } catch (e) {
      next(new Error("Unauthorized, Access Denied"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;

    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);

    await User.findByIdAndUpdate(userId, { online: true });
    socket.broadcast.emit("user:online", { userId });

    socket.on("conversation:join", async ({ conversationId }) => {
      socket.join(conversationId);
    });

    socket.on("typing:start", ({ conversationId }) => {
      socket.to(conversationId).emit("typing:start", { userId });
    });

    socket.on("typing:stop", ({ conversationId }) => {
      socket.to(conversationId).emit("typing:stop", { userId });
    });

    socket.on("message:send", async ({ to, text, clientId }) => {
      if (!to || !text) return;
      let convo = await Conversation.findOne({
        participants: { $all: [userId, to], $size: 2 },
      });
      if (!convo)
        convo = await Conversation.create({ participants: [userId, to] });

      const msg = await Message.create({
        conversation: convo._id,
        sender: userId,
        receiver: to,
        body: text,
        status: "sent",
      });

      convo.lastMessage = { body: text, at: msg.createdAt, sender: userId };
      await convo.save();

      const payload = { ...serializeMessage(msg), clientId: clientId || null };
      io.to(convo._id.toString()).emit("message:new", payload);

      const receiverOnline =
        onlineUsers.has(to) && onlineUsers.get(to).size > 0;
      if (receiverOnline) {
        await Message.findByIdAndUpdate(msg._id, {
          status: "delivered",
          deliveredAt: new Date(),
        });
        io.to(convo._id.toString()).emit("message:delivered", {
          messageId: msg._id.toString(),
          conversationId: convo._id.toString(),
        });
      }
    });

    socket.on("message:read", async ({ conversationId, messageIds }) => {
      if (!Array.isArray(messageIds) || messageIds.length === 0) return;
      await Message.updateMany(
        { _id: { $in: messageIds }, receiver: userId },
        { status: "read", readAt: new Date() }
      );
      io.to(conversationId).emit("message:read", {
        messageIds,
        readerId: userId,
        conversationId,
      });
    });

    socket.on("disconnect", async () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
          const now = new Date();
          await User.findByIdAndUpdate(userId, {
            online: false,
            lastSeen: now,
          });
          socket.broadcast.emit("user:offline", {
            userId,
            lastSeen: now.toISOString(),
          });
        }
      }
    });
  });

  return io;
}

module.exports = { initSocket };
