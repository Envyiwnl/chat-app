require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("../src/config/db");
const User = require("../src/models/User");

(async () => {
  await connectDB();
  await User.deleteMany({});
  const pwd = await bcrypt.hash("test@123", 10);
  const users = await User.insertMany([
    { username: "Ayushree", name: "Ayushree Das", passwordHash: pwd },
    { username: "Ankita", name: "Ankita Sharma", passwordHash: pwd },
    { username: "Parvez", name: "Parvez Mussarf", passwordHash: pwd },
  ]);
  console.log(
    "Seeded users:",
    users.map((u) => u.username)
  );
  process.exit(0);
})();
