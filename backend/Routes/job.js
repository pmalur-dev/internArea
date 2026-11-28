const express = require("express");
const router = express.Router();
const Job = require("../Model/Job");

const DEFAULT_JOBS = [
  {
    title: "Full Stack Developer",
    company: "Amazon",
    location: "Bengaluru",
    Experience: "0-2 years",
    category: "Engineering",
    aboutCompany: "Global leader in e-commerce and cloud computing.",
    aboutJob: "Develop end-to-end features across React, TypeScript, and Node.js services.",
    whoCanApply: "Graduates with strong knowledge of React, Node.js, and databases.",
    perks: "Health insurance, hybrid flexibility, annual bonus",
    AdditionalInfo: "Full-time permanent position.",
    CTC: "₹12 LPA",
    StartDate: "Immediate"
  },
  {
    title: "Data Analyst",
    company: "Microsoft",
    location: "Remote",
    Experience: "1+ years",
    category: "Data Science",
    aboutCompany: "Empowering every person and organization on the planet to achieve more.",
    aboutJob: "Analyze product telemetry with SQL, Python, and Power BI dashboards.",
    whoCanApply: "Candidates experienced in SQL, Python, and analytical reporting.",
    perks: "Remote work, stock options, learning allowance",
    AdditionalInfo: "Remote role with flexible working hours.",
    CTC: "₹10 LPA",
    StartDate: "Immediate"
  },
  {
    title: "Product Designer (UI/UX)",
    company: "Flipkart",
    location: "Bengaluru",
    Experience: "1-3 years",
    category: "Design",
    aboutCompany: "India's leading digital commerce marketplace.",
    aboutJob: "Own end-to-end UX research, Figma prototypes, and design systems.",
    whoCanApply: "Designers proficient in Figma, prototyping, and usability testing.",
    perks: "Creative studio, health coverage, annual retreats",
    AdditionalInfo: "Portfolio link required.",
    CTC: "₹11 LPA",
    StartDate: "Next Month"
  },
  {
    title: "Junior Software Engineer",
    company: "Razorpay",
    location: "Hyderabad",
    Experience: "0-1 years",
    category: "Engineering",
    aboutCompany: "Full-stack financial solutions and payment gateway platform.",
    aboutJob: "Work on reliable payment APIs, webhooks, and merchant dashboards.",
    whoCanApply: "B.Tech / MCA graduates with solid DSA and backend skills.",
    perks: "Health benefits, hybrid work, performance bonus",
    AdditionalInfo: "Fast-paced fintech engineering team.",
    CTC: "₹9.5 LPA",
    StartDate: "Immediate"
  }
];

router.post("/", async (req, res) => {
  try {
    const jobdata = new Job({
      title: req.body.title,
      company: req.body.company,
      location: req.body.location,
      Experience: req.body.Experience,
      category: req.body.category,
      aboutCompany: req.body.aboutCompany,
      aboutJob: req.body.aboutJob,
      whoCanApply: req.body.whoCanApply,
      perks: req.body.perks,
      AdditionalInfo: req.body.AdditionalInfo,
      CTC: req.body.CTC,
      StartDate: req.body.StartDate || req.body.startDate,
    });
    const data = await jobdata.save();
    res.status(201).json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to post job" });
  }
});

router.get("/", async (req, res) => {
  try {
    let data = await Job.find().sort({ createdAt: -1 });
    if (data.length === 0) {
      data = await Job.insertMany(DEFAULT_JOBS);
    }
    res.status(200).json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "internal server error" });
  }
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const data = await Job.findById(id);
    if (!data) {
      return res.status(404).json({ error: "Jobs not found" });
    }
    res.status(200).json(data);
  } catch (error) {
    console.log(error);
    res.status(404).json({ error: "internal server error" });
  }
});

module.exports = router;
