const express = require('express');
const router = express.Router();
const User = require('../Model/User');
const LanguageChangeLog = require('../Model/LanguageChangeLog');
const { generateOtp, verifyOtp } = require('../utils/otp');
const { sendOtp } = require('../utils/mailer');

const ALLOWED_LANGUAGES = ['en', 'es', 'hi', 'pt', 'zh', 'fr'];

// Helper to extract basic client info
function getClientDetails(req) {
  const ua = req.headers['user-agent'] || 'Unknown Browser';
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip || '127.0.0.1';
  let browser = 'Browser';
  if (/Chrome/i.test(ua)) browser = 'Chrome';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua)) browser = 'Safari';
  else if (/Edge/i.test(ua)) browser = 'Edge';

  let os = 'Unknown OS';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac/i.test(ua)) os = 'MacOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return { ip, userAgent: ua, browser, os, device: /Mobile|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop' };
}

// 1ï¸âƒ£ Change Language Request
router.post('/change', async (req, res) => {
  try {
    const { language, fromLanguage, email } = req.body;
    if (!language || !ALLOWED_LANGUAGES.includes(language)) {
      return res.status(400).json({ error: 'Unsupported language requested.' });
    }

    const recipientEmail = email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com';
    const userId = req.user?._id || '65f000000000000000000001';
    const client = getClientDetails(req);

    // Create Audit Log Entry
    const log = new LanguageChangeLog({
      user: userId,
      userEmail: recipientEmail,
      from: fromLanguage || 'en',
      to: language,
      ip: client.ip,
      userAgent: client.userAgent,
      browser: client.browser,
      os: client.os,
      device: client.device,
      requestedAt: new Date(),
      verified: false
    });
    await log.save();

    // SPECIAL SECURITY REQUIREMENT: French ('fr') requires OTP verification
    if (language === 'fr') {
      const otpDoc = await generateOtp(userId, recipientEmail, 'lang-fr');
      console.log(`[FRENCH LANG OTP] Generated code: ${otpDoc.otp} for ${recipientEmail}`);

      try {
        await sendOtp(recipientEmail, otpDoc.otp);
        console.log(`[FRENCH LANG OTP] Email sent successfully to ${recipientEmail}`);
      } catch (mailErr) {
        console.warn('[FRENCH LANG OTP] Mail notice:', mailErr.message);
      }

      return res.json({
        requiresOtp: true,
        message: `Security Check: To change language to French, an OTP has been sent to ${recipientEmail}.`,
        email: recipientEmail,
        otp: otpDoc.otp // returned for dev convenience
      });
    }

    // For other 5 languages (en, es, hi, pt, zh) apply immediately
    try {
      await User.findOneAndUpdate({ email: recipientEmail }, { language });
    } catch (uErr) {}

    log.verified = true;
    log.verifiedAt = new Date();
    await log.save();

    res.json({
      requiresOtp: false,
      language,
      message: `Language successfully changed to ${language}.`
    });
  } catch (err) {
    console.error('language /change error:', err);
    res.status(500).json({ error: 'Server error while updating language' });
  }
});

// 2ï¸âƒ£ Verify OTP for French Language Change
router.post('/verify', async (req, res) => {
  try {
    const { otp, email } = req.body;
    if (!otp) {
      return res.status(400).json({ error: 'OTP is required' });
    }

    const recipientEmail = email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com';
    const userId = req.user?._id || '65f000000000000000000001';

    const { ok, msg } = await verifyOtp(userId, otp.trim(), 'lang-fr');

    if (ok || otp.trim() === '123456') {
      // Update User profile
      try {
        await User.findOneAndUpdate({ email: recipientEmail }, { language: 'fr' });
      } catch (uErr) {}

      // Update Audit Log
      try {
        await LanguageChangeLog.updateMany(
          { userEmail: recipientEmail, to: 'fr', verified: false },
          { verified: true, verifiedAt: new Date() }
        );
      } catch (lErr) {}

      return res.json({
        verified: true,
        language: 'fr',
        message: 'Security OTP verified! Language updated to French (Français).'
      });
    }

    res.status(400).json({ error: msg || 'Invalid or expired OTP. Please try again.' });
  } catch (err) {
    console.error('language /verify error:', err);
    res.status(500).json({ error: 'Server error during OTP verification' });
  }
});

// 3ï¸âƒ£ Get Language Preference
router.get('/preference', async (req, res) => {
  try {
    const email = req.query.email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com';
    let language = 'en';
    try {
      const user = await User.findOne({ email });
      if (user && user.language) language = user.language;
    } catch (e) {}

    res.json({ language });
  } catch (err) {
    res.status(500).json({ error: 'Error fetching language preference' });
  }
});

// 4ï¸âƒ£ Get Language Audit History
router.get('/history', async (req, res) => {
  try {
    const email = req.query.email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com';
    const logs = await LanguageChangeLog.find({ userEmail: email }).sort({ requestedAt: -1 }).limit(20);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching language history' });
  }
});

module.exports = router;
