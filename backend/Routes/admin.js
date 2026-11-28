const express = require("express");
const router = express.Router();

router.post("/adminlogin", (req, res) => {
  const adminuser = process.env.ADMIN_USERNAME;
  const adminpass = process.env.ADMIN_PASSWORD;
  if (!adminuser || !adminpass) {
    return res.status(500).json({ error: "Admin credentials are not configured in environment variables" });
  }
  const { username, password } = req.body;
  if (username === adminuser && password === adminpass) {
    return res.status(200).json({ message: "admin is here", username: adminuser });
  }
  return res.status(401).json({ error: "Invalid credentials" });
});

module.exports = router;
