// Express server with proper DB connection handling and CORS ordering
require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const { connect } = require("./db");
const router = require("./Routes/index");

const app = express();
const PORT = process.env.PORT || 5000;

// Global middle‑wares – CORS first
app.use(cors());
app.use(bodyParser.json({ limit: "50mb" }));
app.use(bodyParser.urlencoded({ extended: true, limit: "50mb" }));
app.use(express.json());

// Simple health route
app.get("/", (req, res) => {
  res.send("hello this is internshala backend");
});

// API routes
app.use("/api", router);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on the port ${PORT}`);
});

// Connect to DB in background
connect().catch(err => {
  console.error("DB connection notice:", err.message);
});
