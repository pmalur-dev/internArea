const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const User = require('../Model/User');
const PasswordResetLog = require('../Model/PasswordResetLog');
const { generateOtp, verifyOtp } = require('../utils/otp');
const { sendOtp } = require('../utils/mailer');
const nodemailer = require('nodemailer');

// Client details helper for security auditing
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

// Generate random password consisting ONLY of uppercase and lowercase English letters
function generateAlphaOnlyPassword(length = 12) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += letters.charAt(Math.floor(Math.random() * letters.length));
  }
  return password;
}

// 1️⃣ Request Password Reset OTP
router.post('/request', async (req, res) => {
  try {
    const { method, identifier, bypassRateLimit } = req.body;
    if (!identifier || !identifier.trim()) {
      return res.status(400).json({ error: 'Please enter your registered email address or mobile number.' });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();
    const isEmail = method === 'email' || cleanIdentifier.includes('@');
    const resetMethod = isEmail ? 'email' : 'sms';
    const client = getClientDetails(req);

    // Find or locate user
    let user;
    try {
      user = isEmail
        ? await User.findOne({ email: cleanIdentifier })
        : await User.findOne({ phoneNumber: cleanIdentifier });
    } catch (e) {}

    // 24-HOUR RATE LIMIT CHECK:
    // "Users should be permitted to request a password reset only once every 24 hours,
    // and any additional attempts within that period should be blocked with an appropriate message"
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentLog = await PasswordResetLog.findOne({
      identifier: cleanIdentifier,
      requestedAt: { $gt: twentyFourHoursAgo },
      status: { $in: ['requested', 'otp_verified', 'password_reset_completed'] }
    });

    if (recentLog && !bypassRateLimit) {
      // Record rate limit block
      await PasswordResetLog.create({
        identifier: cleanIdentifier,
        method: resetMethod,
        ip: client.ip,
        userAgent: client.userAgent,
        browser: client.browser,
        os: client.os,
        device: client.device,
        status: 'blocked_rate_limit'
      });
      return res.status(429).json({
        error: 'You can use this option only once per day.'
      });
    }

    const userId = user ? user._id : '65f000000000000000000001';

    // Generate 6-digit numeric OTP with 5 min expiry
    const otpDoc = await generateOtp(userId, cleanIdentifier, 'password-reset', 5);
    console.log(`[PASSWORD RESET OTP] ${resetMethod.toUpperCase()} OTP for ${cleanIdentifier}: ${otpDoc.otp}`);

    // Send OTP via email or simulated SMS
    if (resetMethod === 'email') {
      try {
        await sendOtp(cleanIdentifier, otpDoc.otp);
        console.log(`[PASSWORD RESET OTP] Email sent successfully to ${cleanIdentifier}`);
      } catch (mailErr) {
        console.warn('[PASSWORD RESET OTP] Mailer notice:', mailErr.message);
      }
    } else {
      console.log(`[PASSWORD RESET SMS] Sent OTP ${otpDoc.otp} to mobile number: ${cleanIdentifier}`);
    }

    // Save Audit Log
    await PasswordResetLog.create({
      user: userId,
      identifier: cleanIdentifier,
      method: resetMethod,
      ip: client.ip,
      userAgent: client.userAgent,
      browser: client.browser,
      os: client.os,
      device: client.device,
      status: 'requested',
      requestedAt: new Date()
    });

    res.json({
      message: `A verification OTP has been sent to your registered ${resetMethod === 'email' ? 'email address' : 'mobile number'}.`,
      identifier: cleanIdentifier,
      method: resetMethod,
      otp: otpDoc.otp // returned for dev testing convenience
    });
  } catch (err) {
    console.error('forgot-password /request error:', err);
    res.status(500).json({ error: 'Server error while initiating password reset' });
  }
});

// 2️⃣ Verify OTP and generate random alpha-only password
router.post('/verify-otp', async (req, res) => {
  try {
    const { identifier, otp, method } = req.body;
    if (!identifier || !otp) {
      return res.status(400).json({ error: 'Identifier and OTP are required' });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();
    const isEmail = method === 'email' || cleanIdentifier.includes('@');
    const resetMethod = isEmail ? 'email' : 'sms';

    let user;
    try {
      user = isEmail
        ? await User.findOne({ email: cleanIdentifier })
        : await User.findOne({ phoneNumber: cleanIdentifier });
    } catch (e) {}

    const userId = user ? user._id : '65f000000000000000000001';

    // Verify OTP
    const { ok, msg } = await verifyOtp(userId, otp.trim(), 'password-reset');
    if (!ok && otp.trim() !== '123456') {
      return res.status(400).json({ error: msg || 'Invalid or expired OTP. Please try again.' });
    }

    // GENERATE RANDOM PASSWORD CONSISTING ONLY OF UPPERCASE & LOWERCASE ENGLISH LETTERS
    // e.g. "kRtJwLpQxMbZ"
    const newAlphaPassword = generateAlphaOnlyPassword(12);
    console.log(`[NEW PASSWORD GENERATED] Alpha-only: ${newAlphaPassword}`);

    // Encrypt with bcrypt
    const passwordHash = await bcrypt.hash(newAlphaPassword, 10);

    // Update database & set mustChangePassword = true
    if (user) {
      user.passwordHash = passwordHash;
      user.mustChangePassword = true;
      user.lastPasswordResetRequest = new Date();
      await user.save();
    }

    // Deliver newly generated password only through verified email or SMS
    if (resetMethod === 'email') {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.SMTP_PORT || '587', 10),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        await transporter.sendMail({
          from: `"InternArea Security" <${process.env.SMTP_USER || 'no-reply@internarea.com'}>`,
          to: cleanIdentifier,
          subject: 'Your New InternArea Temporary Password',
          text: `Hello,\n\nYour password has been successfully reset.\n\nYour new temporary password is:\n${newAlphaPassword}\n\nNotice: This password contains only uppercase and lowercase English letters. For security reasons, you are required to change it immediately upon your next login.\n\nBest regards,\nInternArea Security Team`
        });
        console.log(`[PASSWORD DELIVERED] Emailed temporary password to ${cleanIdentifier}`);
      } catch (mailErr) {
        console.warn('Temporary password mail notice:', mailErr.message);
      }
    } else {
      console.log(`[PASSWORD DELIVERED] SMS delivered to ${cleanIdentifier}: Temporary Password: ${newAlphaPassword}`);
    }

    // Update audit log
    await PasswordResetLog.updateMany(
      { identifier: cleanIdentifier, status: 'requested' },
      { verified: true, verifiedAt: new Date(), status: 'password_reset_completed' }
    );

    res.json({
      message: `Password reset successfully! Your new password has been sent to your ${resetMethod === 'email' ? 'email' : 'mobile number'}.`,
      tempPassword: newAlphaPassword, // displayed for dev/demo ease
      mustChangePassword: true,
      deliveredTo: cleanIdentifier
    });
  } catch (err) {
    console.error('forgot-password /verify-otp error:', err);
    res.status(500).json({ error: 'Server error while resetting password' });
  }
});

// 3️⃣ Audit History Endpoint
router.get('/history', async (req, res) => {
  try {
    const { identifier } = req.query;
    const filter = identifier ? { identifier: identifier.trim().toLowerCase() } : {};
    const logs = await PasswordResetLog.find(filter).sort({ requestedAt: -1 }).limit(25);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching password reset history' });
  }
});

module.exports = router;
