const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { signToken } = require("../utils/jwt");

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { username, name, password } = req.body;
    if (!username || !name || !password)
      return res.status(400).json({ message: "All fields are required" });
    const exists = await User.findOne({ username });
    if (exists)
      return res
        .status(400)
        .json({ message: "Username already taken Please choose another one" });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ username, name, passwordHash });
    const token = signToken(user._id);
    res.json({ token, user: { id: user._id.toString(), username, name } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: "Invalid Credentials" });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: "Invalid Credentials" });
    const token = signToken(user._id);
    res.json({
      token,
      user: { id: user._id, username: user.username, name: user.name },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
