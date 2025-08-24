const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const { authMiddleware } = require("./middleware/auth");

const authRoutes = require("./routes/auth");
const messageRoutes = require("./routes/messages");
const userRoutes = require("./routes/users");

function createApp() {
  const app = express();
  app.use(cors({ origin: "*" }));
  app.use(express.json());
  app.use(morgan("dev"));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/auth", authRoutes);
  app.use(authMiddleware);
  app.use("/users", userRoutes);
  app.use("/conversations", messageRoutes);

  return app;
}

module.exports = createApp;
