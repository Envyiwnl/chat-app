const express = require("express");
const User = require("../models/User");

const router = express.Router();

router.get("/", async (req, res) => {
  const me = req.userId;
  const users = await User.find({ _id: { $ne: me } })
    .select("username name online lastSeen")
    .sort({ online: -1, name: 1 });
  res.json(
    users.map((u) => ({
      id: u._id,
      username: u.username,
      name: u.name,
      online: u.online,
      lastSeen: u.lastSeen,
    }))
  );
});

module.exports = router;
