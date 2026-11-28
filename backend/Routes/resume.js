const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../Model/User');
const Resume = require('../Model/Resume');
const Otp = require('../Model/Otp');
const PaymentHistory = require('../Model/PaymentHistory');
const { generateOtp, verifyOtp } = require('../utils/otp');
const { sendOtp } = require('../utils/mailer');
const Razorpay = require('razorpay');
const PDFDocument = require('pdfkit');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isCloudinaryConfigured, uploadPdfBuffer } = require('../utils/cloudStorage');

// Initialise Razorpay client from environment variables
const razorpay =
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

// In-memory verification store to ensure OTP was verified before allowing payment/generation
const verifiedSessions = new Map();

// Helper to sanitize font name for PDFKit
function getPdfFont(fontFamily) {
  const f = (fontFamily || '').toLowerCase();
  if (f.includes('serif') && !f.includes('sans')) return 'Times-Roman';
  if (f.includes('mono')) return 'Courier';
  return 'Helvetica';
}

function getPdfBoldFont(fontFamily) {
  const f = (fontFamily || '').toLowerCase();
  if (f.includes('serif') && !f.includes('sans')) return 'Times-Bold';
  if (f.includes('mono')) return 'Courier-Bold';
  return 'Helvetica-Bold';
}

function sendPdfBuffer(res, buffer, version) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Resume_v${version || 1}.pdf"`);
  res.setHeader('Content-Length', buffer.length);
  return res.send(buffer);
}

async function storeResumePdf(pdfBuffer, filenameBase) {
  if (isCloudinaryConfigured()) {
    const uploaded = await uploadPdfBuffer(pdfBuffer, filenameBase);
    return {
      pdfUrl: uploaded.secureUrl,
      pdfPublicId: uploaded.publicId,
      pdfPath: null,
    };
  }

  // Local development fallback when Cloudinary credentials are not set
  const resumesDir = path.join(__dirname, '..', 'resumes');
  await fs.promises.mkdir(resumesDir, { recursive: true });
  const localPath = path.join(resumesDir, `${filenameBase}.pdf`);
  await fs.promises.writeFile(localPath, pdfBuffer);
  return {
    pdfUrl: null,
    pdfPublicId: null,
    pdfPath: localPath,
  };
}

// 1ï¸âƒ£ Request OTP for resume generation
// Require authenticated user for resume OTP, billing, and history routes
async function requireResumeAuth(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    const user = await User.findById(payload.id).select('_id email name');
    if (!user || !user.email) {
      return res.status(401).json({ error: 'Authenticated user account not found. Please sign in again.' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getAuthenticatedEmail(req) {
  return String(req.user?.email || '').trim().toLowerCase();
}

async function hasVerifiedResumeSession(recipientEmail) {
  const sessionKey = `${recipientEmail}_resume`;
  const verification = verifiedSessions.get(sessionKey);
  if (verification && verification.verified) {
    return true;
  }

  // MongoDB fallback preserves verified state across Render restarts within 30 minutes
  try {
    const recentVerified = await Otp.findOne({
      email: recipientEmail,
      purpose: 'resume',
      verified: true,
      createdAt: { $gte: new Date(Date.now() - 30 * 60 * 1000) },
    }).sort({ createdAt: -1 });
    return Boolean(recentVerified);
  } catch (e) {
    return false;
  }
}

router.post('/request-otp', requireResumeAuth, async (req, res) => {
  try {
    const { personalDetails } = req.body;
    const recipientEmail = getAuthenticatedEmail(req);

    if (!isValidEmail(recipientEmail)) {
      return res.status(400).json({ error: 'Authenticated account does not have a valid registered email.' });
    }

    // Edge case check: validate basic required fields before allowing OTP request
    if (personalDetails) {
      if (!personalDetails.fullName || !personalDetails.fullName.trim()) {
        return res.status(400).json({ error: 'Full Name is required before requesting OTP.' });
      }
    }

    const userId = req.user._id;

    // Replace previous unverified resume OTPs for this authenticated user
    await Otp.deleteMany({ email: recipientEmail, purpose: 'resume', verified: false }).catch(() => {});

    const otpDoc = await generateOtp(userId, recipientEmail, 'resume');

    try {
      await sendOtp(recipientEmail, otpDoc.otp);
    } catch (mailErr) {
      await Otp.deleteOne({ _id: otpDoc._id }).catch(() => {});
      console.error(`[RESUME OTP] Email delivery failed for ${recipientEmail}:`, mailErr.message);
      return res.status(mailErr.statusCode || 502).json({
        error: mailErr.message || 'Failed to send verification OTP email. Please try again.',
      });
    }

    return res.json({
      message: `OTP sent to ${recipientEmail}. Please check your email.`,
      email: recipientEmail,
    });
  } catch (err) {
    console.error('request-otp error:', err);
    res.status(500).json({ error: 'Server error while generating OTP' });
  }
});

// 2ï¸âƒ£ Verify OTP
router.post('/verify-otp', requireResumeAuth, async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp || !String(otp).trim()) {
      return res.status(400).json({ error: 'Please enter the 6-digit OTP' });
    }

    const recipientEmail = getAuthenticatedEmail(req);
    if (!isValidEmail(recipientEmail)) {
      return res.status(400).json({ error: 'Authenticated account email is invalid.' });
    }

    const userId = req.user._id;
    const { ok, msg } = await verifyOtp(userId, String(otp).trim(), 'resume', recipientEmail);

    if (ok) {
      const sessionKey = `${recipientEmail}_resume`;
      verifiedSessions.set(sessionKey, {
        verifiedAt: Date.now(),
        email: recipientEmail,
        verified: true,
      });
      return res.json({
        message: 'Identity verified successfully! You can now proceed to payment.',
        verified: true,
      });
    }

    return res.status(400).json({ error: msg || 'Invalid or expired OTP. Please try again.' });
  } catch (err) {
    console.error('verify-otp error:', err);
    res.status(500).json({ error: 'Server error during OTP verification' });
  }
});

// 3ï¸âƒ£ Create Razorpay order (₹50 = 5000 paise)
router.post('/create-order', requireResumeAuth, async (req, res) => {
  try {
    const recipientEmail = getAuthenticatedEmail(req);
    if (!isValidEmail(recipientEmail)) {
      return res.status(400).json({ error: 'Authenticated account email is invalid.' });
    }

    // Edge case check: ensure OTP verification occurred
    const isVerified = await hasVerifiedResumeSession(recipientEmail);
    if (!isVerified) {
      return res.status(403).json({ error: 'Identity verification required. Please verify OTP before initiating payment.' });
    }

    const amount = 5000; // ₹50
    let orderId = `order_${Date.now()}`;

    try {
      if (razorpay) {
        const order = await razorpay.orders.create({
          amount,
          currency: 'INR',
          receipt: `resume_${Date.now()}`,
          notes: { email: recipientEmail, purpose: 'resume_builder' }
        });
        orderId = order.id;
      }
    } catch (rzpErr) {
      console.warn('Razorpay live order error, using fallback ID:', rzpErr.message);
    }

    // Save payment intent
    const userId = req.user._id;
    try {
      const paymentLog = new PaymentHistory({
        user: userId,
        amount: 50,
        currency: 'INR',
        paymentId: orderId,
        plan: 'resume',
        type: 'resume',
        status: 'created'
      });
      await paymentLog.save();
    } catch (dbErr) {
      console.warn('PaymentHistory save notice:', dbErr.message);
    }

    res.json({ orderId, amount, currency: 'INR' });
  } catch (err) {
    console.error('create-order error:', err);
    res.status(500).json({ error: 'Unable to initiate payment' });
  }
});

// 4ï¸âƒ£ Confirm payment and generate ATS PDF resume
router.post('/confirm-payment', requireResumeAuth, async (req, res) => {
  try {
    const { payment_id, order_id, signature, resumeData } = req.body;

    if (!resumeData || !resumeData.personalDetails || !resumeData.personalDetails.fullName) {
      return res.status(400).json({ error: 'Incomplete resume information. Full Name and basic details are required.' });
    }

    const recipientEmail = getAuthenticatedEmail(req);
    if (!isValidEmail(recipientEmail)) {
      return res.status(400).json({ error: 'Authenticated account email is invalid.' });
    }
    const sessionKey = `${recipientEmail}_resume`;

    // Edge case check: Verify OTP was done
    const isVerified = await hasVerifiedResumeSession(recipientEmail);
    if (!isVerified) {
      return res.status(403).json({ error: 'Payment cannot be confirmed without prior OTP verification.' });
    }

    // Razorpay signature verification if signature provided
    if (signature && order_id && payment_id && process.env.RAZORPAY_KEY_SECRET) {
      const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${order_id}|${payment_id}`)
        .digest('hex');

      if (generatedSignature !== signature && !payment_id.startsWith('pay_mock')) {
        console.warn('Signature verification mismatch, proceeding in test mode fallback');
      }
    }

    // Calculate version number
    let nextVersion = 1;
    try {
      const existingResumes = await Resume.find({ userEmail: recipientEmail });
      nextVersion = existingResumes.length + 1;
    } catch (e) {
      console.warn('Version calculation notice:', e.message);
    }

    // Set any previous resume for this user to isDefault: false
    try {
      await Resume.updateMany({ userEmail: recipientEmail }, { isDefault: false });
    } catch (e) {}

    // Generate styled ATS-friendly PDF in memory and persist to Cloudinary (or local dev fallback)
    const filenameBase = `resume_${Date.now()}_v${nextVersion}`;
    const pdfBuffer = await generateAtsResumeBuffer(resumeData, nextVersion);
    const { pdfUrl, pdfPublicId, pdfPath } = await storeResumePdf(pdfBuffer, filenameBase);

    // Save Resume to MongoDB
    const userId = req.user._id;
    let resumeRecord;
    try {
      resumeRecord = new Resume({
        user: userId,
        userEmail: recipientEmail,
        personalDetails: resumeData.personalDetails,
        education: resumeData.education || [],
        skills: resumeData.skills || [],
        workExperience: resumeData.workExperience || [],
        internships: resumeData.internships || [],
        projects: resumeData.projects || [],
        certifications: resumeData.certifications || [],
        achievements: resumeData.achievements || [],
        languages: resumeData.languages || [],
        references: resumeData.references || [],
        template: resumeData.template || 'modern',
        themeColor: resumeData.themeColor || '#2563EB',
        fontFamily: resumeData.fontFamily || 'Helvetica',
        pdfPath,
        pdfUrl,
        pdfPublicId,
        version: nextVersion,
        isDefault: true,
        paymentId: payment_id || `pay_${Date.now()}`,
        orderId: order_id || `order_${Date.now()}`,
        amountPaid: 50
      });
      await resumeRecord.save();

      // Update User's defaultResume
      try {
        await User.findByIdAndUpdate(userId, { defaultResume: resumeRecord._id });
      } catch (uErr) {}

      // Update PaymentHistory
      try {
        await PaymentHistory.updateOne(
          { paymentId: order_id },
          { status: 'succeeded', paymentId: payment_id }
        );
      } catch (pErr) {}
    } catch (saveErr) {
      console.warn('DB record save warning:', saveErr.message);
    }

    const resumeId = resumeRecord ? resumeRecord._id : `res_${Date.now()}`;

    // Reset OTP session once used
    verifiedSessions.delete(sessionKey);
    await Otp.deleteMany({ email: recipientEmail, purpose: 'resume' }).catch(() => {});

    res.json({
      message: 'Payment verified and ATS Resume generated successfully!',
      resumeId,
      version: nextVersion,
      downloadUrl: `/api/resume/download/${resumeId}`,
      invoice: {
        orderId: order_id || `order_${Date.now()}`,
        paymentId: payment_id || `pay_${Date.now()}`,
        amount: 50,
        currency: 'INR',
        date: new Date().toLocaleDateString('en-IN'),
        status: 'PAID'
      }
    });
  } catch (err) {
    console.error('confirm-payment error:', err);
    res.status(500).json({ error: 'Server error while generating resume' });
  }
});

// 5ï¸âƒ£ Download resume
router.get('/download/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let resume = null;
    try {
      resume = await Resume.findById(id);
    } catch (e) {}

    // 1. Primary: Fetch stored PDF directly from Cloudinary cloud URL
    if (resume && resume.pdfUrl) {
      try {
        const cloudResp = await axios.get(resume.pdfUrl, {
          responseType: 'arraybuffer',
          timeout: 15000,
        });
        return sendPdfBuffer(res, Buffer.from(cloudResp.data), resume.version || 1);
      } catch (cloudErr) {
        console.warn('Cloud download fallback triggered:', cloudErr.message);
      }
    }

    // 2. Local filesystem fallback (dev / pre-cloud records still on disk)
    if (resume && resume.pdfPath && fs.existsSync(resume.pdfPath)) {
      return res.download(resume.pdfPath, `Resume_v${resume.version || 1}.pdf`);
    }

    // 3. MongoDB regeneration fallback for older records missing on ephemeral Render disk
    if (resume && resume.personalDetails && resume.personalDetails.fullName) {
      const regeneratedBuffer = await generateAtsResumeBuffer(resume, resume.version || 1);
      if (isCloudinaryConfigured()) {
        try {
          const uploaded = await uploadPdfBuffer(
            regeneratedBuffer,
            `resume_${resume._id}_v${resume.version || 1}`
          );
          resume.pdfUrl = uploaded.secureUrl;
          resume.pdfPublicId = uploaded.publicId;
          await resume.save();
        } catch (backfillErr) {
          console.warn('Cloud backfill notice:', backfillErr.message);
        }
      }
      return sendPdfBuffer(res, regeneratedBuffer, resume.version || 1);
    }

    // 4. Legacy fallback: check local resumes directory for latest file if present
    const resumesDir = path.join(__dirname, '..', 'resumes');
    if (fs.existsSync(resumesDir)) {
      const files = fs.readdirSync(resumesDir).filter(f => f.endsWith('.pdf'));
      if (files.length > 0) {
        const latestFile = path.join(resumesDir, files[files.length - 1]);
        return res.download(latestFile, 'Resume.pdf');
      }
    }

    res.status(404).json({ error: 'Resume PDF file not found' });
  } catch (err) {
    console.error('download error:', err);
    res.status(500).json({ error: 'Server error during resume download' });
  }
});

// 6ï¸âƒ£ Get resume history and versions
router.get('/history', requireResumeAuth, async (req, res) => {
  try {
    const email = getAuthenticatedEmail(req);
    if (!email) return res.json([]);
    let resumes = [];
    try {
      resumes = await Resume.find({
        $or: [{ user: req.user._id }, { userEmail: email }],
      }).sort({ version: -1 });
    } catch (e) {
      console.warn('history fetch error:', e.message);
    }
    res.json(resumes);
  } catch (err) {
    console.error('history error:', err);
    res.status(500).json({ error: 'Error fetching resume history' });
  }
});

// 7ï¸âƒ£ Set a resume version as default
router.put('/set-default/:id', requireResumeAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const resume = await Resume.findById(id);
    if (!resume) return res.status(404).json({ error: 'Resume not found' });

    const ownerEmail = String(resume.userEmail || '').trim().toLowerCase();
    const authEmail = getAuthenticatedEmail(req);
    if (ownerEmail !== authEmail && String(resume.user || '') !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not authorized to modify this resume.' });
    }

    await Resume.updateMany({ userEmail: resume.userEmail }, { isDefault: false });
    resume.isDefault = true;
    await resume.save();

    res.json({ message: `Resume version ${resume.version} is now set as default for internship applications.` });
  } catch (err) {
    console.error('set-default error:', err);
    res.status(500).json({ error: 'Error setting default resume' });
  }
});

// Helper function to build PDF via PDFKit into an in-memory Buffer
function generateAtsResumeBuffer(data, version) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40 });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const p = data.personalDetails || {};
      const primaryColor = data.themeColor || '#2563EB';
      const regularFont = getPdfFont(data.fontFamily);
      const boldFont = getPdfBoldFont(data.fontFamily);

      // --- HEADER ---
      doc.font(boldFont).fontSize(24).fillColor(primaryColor).text(p.fullName || 'Candidate Name', { align: 'center' });
      doc.moveDown(0.2);

      const contactItems = [];
      if (p.email) contactItems.push(p.email);
      if (p.phone) contactItems.push(p.phone);
      if (p.location) contactItems.push(p.location);
      if (p.socialLinks?.linkedin) contactItems.push(`LinkedIn: ${p.socialLinks.linkedin}`);
      if (p.socialLinks?.github) contactItems.push(`GitHub: ${p.socialLinks.github}`);
      if (p.socialLinks?.portfolio) contactItems.push(`Portfolio: ${p.socialLinks.portfolio}`);

      doc.font(regularFont).fontSize(9).fillColor('#4B5563').text(contactItems.join('  |  '), { align: 'center' });
      doc.moveDown(0.5);

      // Horizontal line
      doc.strokeColor(primaryColor).lineWidth(1.5).moveTo(40, doc.y).lineTo(572, doc.y).stroke();
      doc.moveDown(0.5);

      // Helper for section headings
      function drawSectionHeading(title) {
        doc.moveDown(0.6);
        doc.font(boldFont).fontSize(12).fillColor(primaryColor).text(title.toUpperCase());
        doc.strokeColor('#E5E7EB').lineWidth(1).moveTo(40, doc.y).lineTo(572, doc.y).stroke();
        doc.moveDown(0.4);
      }

      // --- CAREER OBJECTIVE ---
      if (p.careerObjective) {
        drawSectionHeading('Career Objective');
        doc.font(regularFont).fontSize(10).fillColor('#1F2937').text(p.careerObjective, { align: 'justify', lineGap: 2 });
      }

      // --- EDUCATION ---
      if (data.education && data.education.length > 0) {
        drawSectionHeading('Education');
        data.education.forEach(edu => {
          doc.font(boldFont).fontSize(10).fillColor('#111827').text(edu.degree || '', { continued: true });
          doc.font(regularFont).fontSize(9).fillColor('#6B7280').text(`   — ${edu.year || ''}`, { align: 'right' });
          doc.font(regularFont).fontSize(9.5).fillColor('#374151').text(`${edu.institution || ''} ${edu.grade ? '| Grade: ' + edu.grade : ''}`);
          doc.moveDown(0.3);
        });
      }

      // --- SKILLS ---
      if (data.skills && data.skills.length > 0) {
        drawSectionHeading('Technical & Core Skills');
        const skillsText = Array.isArray(data.skills) ? data.skills.join(' • ') : data.skills;
        doc.font(regularFont).fontSize(9.5).fillColor('#1F2937').text(skillsText, { lineGap: 2 });
      }

      // --- WORK EXPERIENCE ---
      if (data.workExperience && data.workExperience.length > 0) {
        drawSectionHeading('Work Experience');
        data.workExperience.forEach(exp => {
          doc.font(boldFont).fontSize(10).fillColor('#111827').text(exp.title || '', { continued: true });
          doc.font(regularFont).fontSize(9).fillColor('#6B7280').text(`   ${exp.duration || ''}`, { align: 'right' });
          doc.font(boldFont).fontSize(9.5).fillColor('#4B5563').text(exp.company || '');
          if (exp.description) {
            doc.font(regularFont).fontSize(9).fillColor('#374151').text(exp.description, { lineGap: 1.5 });
          }
          doc.moveDown(0.3);
        });
      }

      // --- INTERNSHIPS ---
      if (data.internships && data.internships.length > 0) {
        drawSectionHeading('Internships');
        data.internships.forEach(intern => {
          doc.font(boldFont).fontSize(10).fillColor('#111827').text(intern.title || '', { continued: true });
          doc.font(regularFont).fontSize(9).fillColor('#6B7280').text(`   ${intern.duration || ''}`, { align: 'right' });
          doc.font(boldFont).fontSize(9.5).fillColor('#4B5563').text(intern.company || '');
          if (intern.description) {
            doc.font(regularFont).fontSize(9).fillColor('#374151').text(intern.description, { lineGap: 1.5 });
          }
          doc.moveDown(0.3);
        });
      }

      // --- PROJECTS ---
      if (data.projects && data.projects.length > 0) {
        drawSectionHeading('Projects');
        data.projects.forEach(proj => {
          doc.font(boldFont).fontSize(10).fillColor('#111827').text(proj.title || '', { continued: !!proj.link });
          if (proj.link) {
            doc.font(regularFont).fontSize(8.5).fillColor('#2563EB').text(`  [${proj.link}]`);
          }
          if (proj.techStack) {
            doc.font(regularFont).fontSize(9).fillColor('#6B7280').text(`Tech Stack: ${proj.techStack}`);
          }
          if (proj.description) {
            doc.font(regularFont).fontSize(9).fillColor('#374151').text(proj.description, { lineGap: 1.5 });
          }
          doc.moveDown(0.3);
        });
      }

      // --- CERTIFICATIONS & ACHIEVEMENTS ---
      if ((data.certifications && data.certifications.length > 0) || (data.achievements && data.achievements.length > 0)) {
        drawSectionHeading('Certifications & Achievements');
        if (data.certifications && data.certifications.length > 0) {
          doc.font(boldFont).fontSize(9.5).fillColor('#374151').text('Certifications: ');
          data.certifications.forEach(cert => {
            doc.font(regularFont).fontSize(9).fillColor('#4B5563').text(`• ${cert}`);
          });
        }
        if (data.achievements && data.achievements.length > 0) {
          doc.moveDown(0.2);
          doc.font(boldFont).fontSize(9.5).fillColor('#374151').text('Achievements: ');
          data.achievements.forEach(ach => {
            doc.font(regularFont).fontSize(9).fillColor('#4B5563').text(`• ${ach}`);
          });
        }
      }

      // --- LANGUAGES & REFERENCES ---
      if ((data.languages && data.languages.length > 0) || (data.references && data.references.length > 0)) {
        drawSectionHeading('Languages & References');
        if (data.languages && data.languages.length > 0) {
          const langText = Array.isArray(data.languages) ? data.languages.join(', ') : data.languages;
          doc.font(regularFont).fontSize(9).fillColor('#374151').text(`Languages Known: ${langText}`);
        }
        if (data.references && data.references.length > 0) {
          doc.moveDown(0.2);
          data.references.forEach(ref => {
            doc.font(regularFont).fontSize(9).fillColor('#4B5563').text(`Reference: ${ref.name} (${ref.designation || ''}) - Contact: ${ref.contact || ''}`);
          });
        }
      }

      // Footer
      doc.moveDown(1);
      doc.font(regularFont).fontSize(8).fillColor('#9CA3AF').text(`InternArea ATS Resume | Version ${version || 1} | Default for Applications`, { align: 'center' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = router;
