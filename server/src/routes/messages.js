const express = require("express");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

const router = express.Router();

// helper function to ensure user is a participant in the conversation
async function ensureParticipant(conversationId, userId) {
  const convo = await Conversation.findById(conversationId);
  if (!convo) return null;
  const ok = convo.participants.some((p) => p.toString() === userId);
  return ok ? convo : null;
}

// get messages for a specific conversation
router.get("/:id/messages", async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;
  const convo = await ensureParticipant(id, userId);
  if (!convo)
    return res.status(404).json({ message: "Conversation not found" });

  const messages = await Message.find({ conversation: id })
    .sort({ createdAt: 1 })
    .limit(50);

  res.json(
    messages.map((m) => ({
      id: m._id,
      conversationId: m.conversation,
      sender: m.sender,
      receiver: m.receiver,
      body: m.body,
      status: m.status,
      createdAt: m.createdAt,
      readAt: m.readAt || null,
    }))
  );
});

// get or create conversation with a specific user and return messages
router.get("/with/:userId", async (req, res) => {
  const me = req.userId;
  const other = req.params.userId;

  let convo = await Conversation.findOne({
    participants: { $all: [me, other], $size: 2 },
  });
  if (!convo) convo = await Conversation.create({ participants: [me, other] });

  const messages = await Message.find({ conversation: convo._id })
    .sort({ createdAt: 1 })
    .limit(50);

  res.json({
    conversationId: convo._id,
    messages: messages.map((m) => ({
      id: m._id,
      conversationId: m.conversation,
      sender: m.sender,
      receiver: m.receiver,
      body: m.body,
      status: m.status,
      createdAt: m.createdAt,
      readAt: m.readAt || null,
    })),
  });
});

module.exports = router;
