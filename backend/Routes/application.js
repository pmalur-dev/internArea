const express = require("express");
const router = express.Router();
const application = require("../Model/Application");
const User = require("../Model/User");

router.post("/", async (req, res) => {
  try {
    const userEmail = req.body.email || (req.body.user && req.body.user.email);
    let userRecord = null;

    if (userEmail) {
      userRecord = await User.findOne({ email: userEmail });
      if (!userRecord) {
        userRecord = await User.create({
          email: userEmail,
          passwordHash: "oauth-or-demo",
          subscriptionStatus: "free",
          applicationQuota: 1,
          applicationsUsed: 0,
          quotaResetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          subscriptionRenewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        });
      }

      const now = new Date();
      // Handle expired paid subscription -> revert to free plan
      if (
        userRecord.subscriptionStatus !== "free" &&
        userRecord.subscriptionRenewalDate &&
        now > userRecord.subscriptionRenewalDate
      ) {
        userRecord.subscriptionStatus = "free";
        userRecord.applicationQuota = 1;
        userRecord.applicationsUsed = 0;
        userRecord.quotaResetDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        await userRecord.save();
      } else if (userRecord.quotaResetDate && now > userRecord.quotaResetDate) {
        // Reset monthly quota at the start of a new billing cycle
        userRecord.applicationsUsed = 0;
        userRecord.quotaResetDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        await userRecord.save();
      }

      const quota = userRecord.applicationQuota ?? 1;
      const used = userRecord.applicationsUsed || 0;

      if (userRecord.subscriptionStatus !== "gold" && used >= quota) {
        return res.status(403).json({
          error: `Monthly application limit reached (${used}/${quota} used on ${userRecord.subscriptionStatus} plan). Please upgrade your subscription or wait until your next billing cycle.`,
          quotaExhausted: true,
          currentPlan: userRecord.subscriptionStatus,
          applicationQuota: quota,
          applicationsUsed: used,
        });
      }
    }

    const applicationipdata = new application({
      company: req.body.company,
      category: req.body.category,
      coverLetter: req.body.coverLetter,
      user: req.body.user,
      Application: req.body.Application,
      body: req.body.body,
    });

    const saved = await applicationipdata.save();

    if (userRecord) {
      userRecord.applicationsUsed = (userRecord.applicationsUsed || 0) + 1;
      await userRecord.save();
    }

    res.status(201).json(saved);
  } catch (error) {
    console.error("Application submit error:", error);
    res.status(500).json({ error: "Failed to submit application" });
  }
});

router.get("/", async (req, res) => {
  try {
    const data = await application.find();
    res.status(200).json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "internal server error" });
  }
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const data = await application.findById(id);
    if (!data) {
      return res.status(404).json({ error: "application not found" });
    }
    res.status(200).json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "internal server error" });
  }
});

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const { action } = req.body;
  let status;
  if (action === "accepted") {
    status = "accepted";
  } else if (action === "rejected") {
    status = "rejected";
  } else {
    return res.status(400).json({ error: "Invalid action" });
  }
  try {
    const updateapplication = await application.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true }
    );
    if (!updateapplication) {
      return res.status(404).json({ error: "Not able to update the application" });
    }
    res.status(200).json({ sucess: true, data: updateapplication });
  } catch (error) {
    res.status(500).json({ error: "internal server error" });
  }
});

module.exports = router;
