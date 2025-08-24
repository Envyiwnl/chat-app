**Chat App — React Native (Expo) + Node.js (Express + Socket.IO) + MongoDB**

A real-time 1:1 chat app with JWT auth, online/offline presence, typing indicators, delivery/read receipts, and message persistence. Mobile client built with React Native (Expo), backend with Express, Socket.IO, and Mongoose.

# Features

- JWT Auth: Register & login, protected routes via middleware.

- User Directory: List all users with online/last seen + last message preview.

- 1:1 Conversations: Auto-create conversation on first message or open.

- Real-Time: Socket.IO for message delivery, typing indicators, presence.

- Persistence: Messages & conversations stored in MongoDB (Mongoose).

- Delivery/Read Receipts: sent → delivered → read with UI ticks.

- Typing Indicators: “typing…” when the other party is composing.

- Presence: Online/Offline + Last seen.

- Optimistic UI: Local message appears instantly, de-duped by clientId.

# Tech Stack

- Mobile: React Native (Expo), React Navigation.

- Backend: Node.js, Express, Socket.IO.

- Database: MongoDB (Atlas or local), Mongoose ODM.

- Auth: JWT (HS256).

- Tooling: Nodemon, Metro, AsyncStorage.

# Folder Structure

chat-app/
├─ mobile/ # React Native (Expo)
│ ├─ app/
│ │ ├─ screens/
│ │ │ ├─ LoginScreen.js
│ │ │ ├─ RegisterScreen.js
│ │ │ ├─ HomeScreen.js
│ │ │ └─ ChatScreen.js
│ │ ├─ components/
│ │ │ ├─ MessageBubble.js
│ │ │ └─ TypingIndicator.js
│ │ └─ navigation/
│ │ └─ RootNavigator.js
│ ├─ context/AuthContext.js
│ ├─ api/client.js
│ ├─ utils/socket.js
│ ├─ config.js
│ ├─ App.js
│ ├─ package.json
│ └─ .gitignore
└─ server/ # Node.js + Express + Socket.IO
├─ src/
│ ├─ app.js
│ ├─ server.js
│ ├─ config/db.js
│ ├─ middleware/auth.js
│ ├─ utils/jwt.js
│ ├─ models/
│ │ ├─ User.js
│ │ ├─ Conversation.js
│ │ └─ Message.js
│ ├─ routes/
│ │ ├─ auth.js
│ │ ├─ users.js
│ │ └─ messages.js
│ └─ sockets/index.js
├─ seed/seed.js
├─ package.json
├─ .env.example
└─ .gitignore

# Prerequisites

- Node.js 18+ (works with 20/22/24)

- Yarn or npm

- MongoDB Atlas connection string (or local MongoDB)

- For device testing: both device and server on the same Wi-Fi/LAN

# Environment Variables

# .env

PORT=5001
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/<db>?retryWrites=true&w=majority
JWT_SECRET=super-secret-change-me

# /mobile/src/config/index.js

export const API_BASE_URL = 'http://<YOUR-LAN-IP>:5001';

# Install

cd server && npm install
cd ../mobile && npm install

# Seed Data

cd server
npm run seed

# Run

- Server

npm run dev

- Mobile

npm start

# Mobile Setup Notes

- Expo Web: Great for quick testing. We prefer websocket transport to avoid polling quirks.

- Real Device: Ensure API_BASE_URL points to your computer’s LAN IP (not localhost).

- Android/Metro “EMFILE”: If you see “too many open files,” increase watch limit.

brew install watchman or npm install watchman

# API Reference

# Auth

- POST /auth/register

Body: { "name": "Alex Canvil", "username":"Alex", "password":"pass123" }

Response: { token, user: { id, name, username } }

- POST /auth/login

Body: { "username":"Alex", "password":"pass123" }

Response: { token, user: { id, name, username } }

Users

- GET /users (Auth required)

Response: [{ id, name, username, online, lastSeen, lastMessage? }]

Conversations / Messages

- GET /conversations/:id/messages (Auth required)

Response: [{ id, conversationId, sender, receiver, body, status, createdAt, readAt }]

- GET /conversations/with/:userId (Auth required)

Creates or returns the 1:1 conversation and returns last 50 messages.

Response: either

{ conversationId, messages: [...] } or

[...] (messages array with conversationId on each doc)

UI handles both response shapes.

# Socket Events

- Client → Server

conversation:join { conversationId }

conversation:leave { conversationId }

typing:start { conversationId }

typing:stop { conversationId }

message:send { to, text, clientId }

message:read { conversationId, messageIds }

- Server → Client

message:new { id, clientId?, conversationId, sender, receiver, body, status, createdAt, readAt }

message:delivered { conversationId, messageId }

message:read { conversationId, messageIds, readerId }

user:online { userId }

user:offline { userId, lastSeen }

# Data Model

- User

{
  _id,
  name: String,
  username: String (unique),
  passwordHash: String,  // bcrypt
  online: Boolean,
  lastSeen: Date,
  createdAt, updatedAt
}

- Conversation

{
  _id,
  participants: [userId, userId], // size 2
  lastMessage: { body: String, at: Date, sender: userId },
  createdAt, updatedAt
}

- Message

{
  _id,
  conversation: conversationId,
  sender: userId,
  receiver: userId,
  body: String,
  status: "sent" | "delivered" | "read",
  createdAt,
  readAt?: Date
}

# Auth & Session Flow

- Register/Login → receive JWT.

- Mobile stores { token, user } in AsyncStorage.

- Socket client connects with { auth: { token } }.

- Express middleware protects /users, /conversations, /messages.

# Real-Time Messaging Flow

- Client A joins room conversationId.

- A sends message:send { to, text, clientId }.

- Server creates/updates DB, emits message:new to the room (includes clientId).

- Both clients in the room receive it.

- Sender reconciles the optimistic bubble using clientId.

- If receiver is online, server updates to delivered and emits message:delivered.

- When receiver opens/reads, they emit message:read, server broadcasts, sender shows read.

# Resilience:

- On socket connect/reconnect, client re-joins the room using a ref of conversationId.

- Typing uses the same ref to avoid race conditions.

# Testing via curl

# LOGIN
curl -s -X POST http://<LAN-IP>:5001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"parvez","password":"pass123"}' | tee /tmp/login.json
TOKEN=$(node -e "console.log(JSON.parse(require('fs').readFileSync('/tmp/login.json')).token)")

# USERS
curl -s http://<LAN-IP>:5001/users -H "Authorization: Bearer $TOKEN" | jq .

# CONVERSATION (create or fetch)
OTHER=<other_user_id>
curl -s http://<LAN-IP>:5001/conversations/with/$OTHER -H "Authorization: Bearer $TOKEN" | jq .

# MESSAGES
CID=<conversation_id>
curl -s http://<LAN-IP>:5001/conversations/$CID/messages -H "Authorization: Bearer $TOKEN" | jq .
