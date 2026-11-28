const express = require("express");
const router = express.Router();
const friend = require("./friend");
const admin = require("./admin");
const intern = require("./internship");
const job = require("./job");
const application = require("./application");
const preference = require("./preference");
const auth = require("./auth");
const resume = require("./resume");
const publicSpace = require("./public");
const subscriptionRazorpay = require("./subscriptionRazorpay");
const language = require("./language");
const forgotPassword = require("./forgotPassword");

router.use("/admin", admin);
router.use("/internship", intern);
router.use("/job", job);
router.use("/application", application);
router.use("/preference", preference);
router.use("/auth/forgot-password", forgotPassword);
router.use("/auth", auth);
router.use("/resume", resume);
router.use("/public", publicSpace);
router.use("/subscription", subscriptionRazorpay);
router.use("/friend", friend);
router.use("/language", language);

module.exports = router;