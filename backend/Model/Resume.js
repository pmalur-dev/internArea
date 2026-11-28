const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ResumeSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  userEmail: { type: String },
  personalDetails: {
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    location: { type: String },
    profilePhoto: { type: String },
    careerObjective: { type: String },
    socialLinks: {
      linkedin: { type: String },
      github: { type: String },
      portfolio: { type: String }
    }
  },
  education: [{
    degree: String,
    institution: String,
    year: String,
    grade: String
  }],
  skills: [{ type: String }],
  workExperience: [{
    title: String,
    company: String,
    duration: String,
    description: String
  }],
  internships: [{
    title: String,
    company: String,
    duration: String,
    description: String
  }],
  projects: [{
    title: String,
    description: String,
    techStack: String,
    link: String
  }],
  certifications: [{ type: String }],
  achievements: [{ type: String }],
  languages: [{ type: String }],
  references: [{
    name: String,
    designation: String,
    contact: String
  }],
  template: { type: String, default: 'modern' },
  themeColor: { type: String, default: '#2563EB' },
  fontFamily: { type: String, default: 'Helvetica' },
  pdfPath: { type: String },
  pdfUrl: { type: String },
  pdfPublicId: { type: String },
  version: { type: Number, default: 1 },
  isDefault: { type: Boolean, default: false },
  paymentId: { type: String },
  orderId: { type: String },
  amountPaid: { type: Number, default: 50 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Resume', ResumeSchema);
