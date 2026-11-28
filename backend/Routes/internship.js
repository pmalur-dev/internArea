const express = require("express");
const router = express.Router();
const Internship = require("../Model/Internship");

const DEFAULT_INTERNSHIPS = [
  {
    title: "Frontend Developer Intern",
    company: "Tech Innovators",
    location: "Remote",
    category: "Engineering",
    aboutCompany: "Tech Innovators builds modern web applications for startups and enterprises.",
    aboutInternship: "Work with React.js, Next.js, and Tailwind CSS to build responsive user interfaces.",
    whoCanApply: "Students skilled in HTML, CSS, JavaScript, and React.",
    perks: "Certificate, Letter of Recommendation, Flexible Hours",
    numberOfOpening: "3",
    stipend: "₹12,000/month",
    startDate: "Immediate",
    additionalInfo: "Fully remote 3-month internship with pre-placement offer opportunity."
  },
  {
    title: "Backend Developer Intern",
    company: "Cloud Systems",
    location: "Bengaluru",
    category: "Engineering",
    aboutCompany: "Cloud Systems specializes in scalable cloud-native APIs and microservices.",
    aboutInternship: "Build and test REST APIs using Node.js, Express, and MongoDB.",
    whoCanApply: "Candidates familiar with Node.js, REST APIs, and MongoDB or SQL.",
    perks: "Certificate, Mentorship, Paid Internship",
    numberOfOpening: "2",
    stipend: "₹15,000/month",
    startDate: "Immediate",
    additionalInfo: "Hybrid role based in Bengaluru."
  },
  {
    title: "UI/UX Design Intern",
    company: "Creative Minds",
    location: "Mumbai",
    category: "Design",
    aboutCompany: "Creative Minds crafts intuitive digital product experiences.",
    aboutInternship: "Design wireframes, prototypes, and UI components in Figma.",
    whoCanApply: "Design students with a portfolio of web/mobile UI work.",
    perks: "Certificate, Portfolio Review, Flexible Hours",
    numberOfOpening: "2",
    stipend: "₹10,000/month",
    startDate: "Next Month",
    additionalInfo: "Great opportunity to ship live consumer designs."
  },
  {
    title: "Data Science Intern",
    company: "DataTech Labs",
    location: "Remote",
    category: "Data Science",
    aboutCompany: "DataTech Labs delivers predictive analytics and AI solutions.",
    aboutInternship: "Clean datasets, build ML models, and visualize metrics in Python.",
    whoCanApply: "Students proficient in Python, Pandas, and SQL.",
    perks: "Certificate, GPU Credits, Flexible Hours",
    numberOfOpening: "4",
    stipend: "₹14,000/month",
    startDate: "Immediate",
    additionalInfo: "Remote 4-month research and engineering internship."
  }
];

router.post("/", async (req, res) => {
  try {
    const Internshipdata = new Internship({
      title: req.body.title,
      company: req.body.company,
      location: req.body.location,
      category: req.body.category,
      aboutCompany: req.body.aboutCompany,
      aboutInternship: req.body.aboutInternship,
      whoCanApply: req.body.whoCanApply,
      perks: req.body.perks,
      numberOfOpening: req.body.numberOfOpening,
      stipend: req.body.stipend,
      startDate: req.body.startDate,
      additionalInfo: req.body.additionalInfo,
    });
    const data = await Internshipdata.save();
    res.status(201).json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to post internship" });
  }
});

router.get("/", async (req, res) => {
  try {
    let data = await Internship.find().sort({ createdAt: -1 });
    if (data.length === 0) {
      data = await Internship.insertMany(DEFAULT_INTERNSHIPS);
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
    const data = await Internship.findById(id);
    if (!data) {
      return res.status(404).json({ error: "internship not found" });
    }
    res.status(200).json(data);
  } catch (error) {
    console.log(error);
    res.status(404).json({ error: "internal server error" });
  }
});

module.exports = router;
