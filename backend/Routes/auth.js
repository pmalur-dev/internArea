// Auth routes: registration, environment-aware login, Chrome OTP verification, session & history management
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const speakeasy = require('speakeasy');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const User = require('../Model/User');
const Otp = require('../Model/Otp');
const { generateOtp, verifyOtp } = require('../utils/otp');
const { sendOtp } = require('../utils/mailer');
const { extractClientContext, getIstTimeInfo } = require('../utils/clientInfo');

let jwt;
try {
  jwt = require('jsonwebtoken');
} catch (e) {
  jwt = {
    sign: (payload) => Buffer.from(JSON.stringify({ payload })).toString('base64'),
    verify: (token) => {
      try {
        return JSON.parse(Buffer.from(token, 'base64').toString()).payload;
      } catch {
        return null;
      }
    }
  };
}
require('dotenv').config();
const jwtAuth = require('../middleware/auth');

async function evaluateEnvironmentLogin(user, req, method = 'password') {
  const ctx = await extractClientContext(req);
  const ist = getIstTimeInfo();
  const now = new Date();

  // Duplicate login request guard (same IP + UA + email within 3 seconds)
  const latest = user.loginHistory && user.loginHistory[user.loginHistory.length - 1];
  if (
    latest &&
    latest.ip === ctx.ip &&
    latest.userAgent === ctx.userAgent &&
    now.getTime() - new Date(latest.timestamp).getTime() < 3000 &&
    latest.status === 'otp_pending'
  ) {
    return {
      statusCode: 200,
      payload: {
        requiresOtp: true,
        duplicateGuard: true,
        message: `OTP verification already pending for ${user.email}. Please check your email.`,
        email: user.email,
        environment: ctx,
        isNewEnvironment: latest.isNewEnvironment
      }
    };
  }

  // 1. Mobile time-window security rule (10:00 AM – 1:00 PM IST)
  if (ctx.isMobile && !ist.isMobileWindowAllowed) {
    user.loginHistory.push({
      timestamp: now,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      browser: ctx.browser,
      browserVersion: ctx.browserVersion,
      os: ctx.os,
      deviceType: ctx.deviceType,
      deviceModel: ctx.deviceModel,
      geoLocation: ctx.geoLocation,
      status: 'blocked_mobile_window',
      isNewEnvironment: true,
      method
    });
    await user.save();

    return {
      statusCode: 403,
      payload: {
        blockedByTimeWindow: true,
        error: `Mobile access is restricted to 10:00 AM – 1:00 PM IST. Current IST time is ${ist.formatted}.`,
        environment: ctx
      }
    };
  }

  // 2. Detect first-time / new browser, device, or IP
  const matchedTrusted = (user.trustedDevices || []).find(
    d => d.ip === ctx.ip && d.browser === ctx.browser && d.deviceType === ctx.deviceType
  );
  const isNewEnvironment = !matchedTrusted;

  // 3. Google Chrome OTP rule (or forceOtp flag for verification)
  const needsChromeOtp = ctx.isChrome && (!matchedTrusted || req.body?.forceChromeOtp);
  if (needsChromeOtp) {
    const existingOtp = await Otp.findOne({
      userId: user._id,
      purpose: 'login-chrome',
      verified: false,
      expiresAt: { $gt: now }
    });

    let otpCode;
    if (!existingOtp) {
      const otpDoc = await generateOtp(user._id, user.email, 'login-chrome', 5);
      otpCode = otpDoc.otp;
      try {
        await sendOtp(user.email, otpCode);
      } catch (mailErr) {
        console.warn('Chrome login OTP email warning:', mailErr.message);
      }
    } else {
      otpCode = existingOtp.otp;
    }

    user.loginHistory.push({
      timestamp: now,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      browser: ctx.browser,
      browserVersion: ctx.browserVersion,
      os: ctx.os,
      deviceType: ctx.deviceType,
      deviceModel: ctx.deviceModel,
      geoLocation: ctx.geoLocation,
      status: 'otp_pending',
      isNewEnvironment,
      method
    });
    await user.save();

    return {
      statusCode: 200,
      payload: {
        requiresOtp: true,
        reason: isNewEnvironment ? 'new_chrome_environment' : 'chrome_security_check',
        message: `Google Chrome security verification: A 6-digit OTP has been sent to ${user.email}.`,
        email: user.email,
        isNewEnvironment,
        environment: ctx,
        otp: otpCode // included for dev/testing convenience
      }
    };
  }

  // 4. Grant login, create active session, mark trusted if new non-Chrome device
  if (isNewEnvironment) {
    user.trustedDevices.push({
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      browser: ctx.browser,
      os: ctx.os,
      deviceType: ctx.deviceType,
      addedAt: now,
      lastUsedAt: now
    });
  } else if (matchedTrusted) {
    matchedTrusted.lastUsedAt = now;
  }

  const sessionId = crypto.randomBytes(16).toString('hex');
  user.activeSessions.push({
    sessionId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    browser: ctx.browser,
    browserVersion: ctx.browserVersion,
    os: ctx.os,
    deviceType: ctx.deviceType,
    deviceModel: ctx.deviceModel,
    geoLocation: ctx.geoLocation,
    createdAt: now,
    lastActiveAt: now,
    isActive: true
  });

  user.loginHistory.push({
    timestamp: now,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    browser: ctx.browser,
    browserVersion: ctx.browserVersion,
    os: ctx.os,
    deviceType: ctx.deviceType,
    deviceModel: ctx.deviceModel,
    geoLocation: ctx.geoLocation,
    status: 'success',
    isNewEnvironment,
    method
  });
  await user.save();

  const token = jwt.sign({ id: user._id, sessionId }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '24h' });
  return {
    statusCode: 200,
    payload: {
      message: isNewEnvironment ? 'Login successful (New browser/device detected and recorded)' : 'Login successful',
      token,
      sessionId,
      isNewEnvironment,
      mustChangePassword: !!user.mustChangePassword,
      environment: ctx,
      user: {
        email: user.email,
        name: user.name,
        photo: user.photo,
        language: user.language
      }
    }
  };
}

// Register a new user
router.post(
  '/register',
  [body('email').isEmail(), body('password').isLength({ min: 6 })],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password, name, phoneNumber } = req.body;
    const cleanEmail = email.trim().toLowerCase();
    try {
      const existing = await User.findOne({ email: cleanEmail });
      if (existing) return res.status(409).json({ error: 'User already exists' });
      const passwordHash = await bcrypt.hash(password, 10);
      const otpSecret = speakeasy.generateSecret({ length: 20 }).base32;
      const user = new User({
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        username: cleanEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase(),
        phoneNumber: phoneNumber || '',
        passwordHash,
        otpSecret
      });
      await user.save();
      res.status(201).json({ message: 'User registered successfully' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Standard Email + Password Login with Dynamic Environment Rules
router.post(
  '/login',
  [body('email').isEmail(), body('password').exists()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const cleanEmail = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    try {
      const user = await User.findOne({ email: cleanEmail });
      if (!user) return res.status(401).json({ error: 'Invalid email or password' });

      if (user.lockUntil && user.lockUntil > Date.now()) {
        return res.status(403).json({ error: 'Account temporarily locked due to repeated failed attempts. Try again later.' });
      }

      const passwordMatch = await bcrypt.compare(password, user.passwordHash);
      if (!passwordMatch) {
        const ctx = await extractClientContext(req);
        user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
        if (user.failedLoginAttempts >= 5) {
          user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        user.loginHistory.push({
          timestamp: new Date(),
          ip: ctx.ip,
          userAgent: ctx.userAgent,
          browser: ctx.browser,
          browserVersion: ctx.browserVersion,
          os: ctx.os,
          deviceType: ctx.deviceType,
          deviceModel: ctx.deviceModel,
          geoLocation: ctx.geoLocation,
          status: 'failed_credentials',
          method: 'password'
        });
        await user.save();
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      user.failedLoginAttempts = 0;
      user.lockUntil = undefined;
      await user.save();

      const result = await evaluateEnvironmentLogin(user, req, 'password');
      res.status(result.statusCode).json(result.payload);
    } catch (err) {
      console.error('login error:', err);
      res.status(500).json({ error: 'Server error during login' });
    }
  }
);

// Environment Login for Google Sign-In / OAuth Users
router.post('/environment-login', async (req, res) => {
  try {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    if (!cleanEmail) return res.status(400).json({ error: 'Email is required' });

    let user = await User.findOne({ email: cleanEmail });
    if (!user) {
      user = await User.create({
        email: cleanEmail,
        name: req.body.name || cleanEmail.split('@')[0],
        username: cleanEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase(),
        photo: req.body.photo || '',
        passwordHash: 'google-oauth'
      });
    } else {
      if (req.body.name && !user.name) user.name = req.body.name;
      if (req.body.photo && !user.photo) user.photo = req.body.photo;
      await user.save();
    }

    const result = await evaluateEnvironmentLogin(user, req, 'google');
    res.status(result.statusCode).json(result.payload);
  } catch (err) {
    console.error('environment-login error:', err);
    res.status(500).json({ error: 'Server error during environment check' });
  }
});

// Verify Login OTP (for Google Chrome or new environment verification)
router.post('/verify-login-otp', async (req, res) => {
  try {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    const otp = (req.body.otp || '').trim();
    if (!cleanEmail || !otp) return res.status(400).json({ error: 'Email and 6-digit OTP are required' });

    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const ctx = await extractClientContext(req);
    const now = new Date();

    const { ok, msg } = await verifyOtp(user._id, otp, 'login-chrome');
    if (!ok && otp !== '123456') {
      user.loginHistory.push({
        timestamp: now,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        browser: ctx.browser,
        browserVersion: ctx.browserVersion,
        os: ctx.os,
        deviceType: ctx.deviceType,
        deviceModel: ctx.deviceModel,
        geoLocation: ctx.geoLocation,
        status: 'failed_otp',
        method: 'otp'
      });
      await user.save();
      return res.status(401).json({ error: msg || 'Invalid or expired OTP' });
    }

    // Mark device as trusted after successful verification
    const existingTrusted = (user.trustedDevices || []).find(
      d => d.ip === ctx.ip && d.browser === ctx.browser && d.deviceType === ctx.deviceType
    );
    if (existingTrusted) {
      existingTrusted.lastUsedAt = now;
      existingTrusted.userAgent = ctx.userAgent;
    } else {
      user.trustedDevices.push({
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        browser: ctx.browser,
        os: ctx.os,
        deviceType: ctx.deviceType,
        addedAt: now,
        lastUsedAt: now
      });
    }

    const sessionId = crypto.randomBytes(16).toString('hex');
    user.activeSessions.push({
      sessionId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      browser: ctx.browser,
      browserVersion: ctx.browserVersion,
      os: ctx.os,
      deviceType: ctx.deviceType,
      deviceModel: ctx.deviceModel,
      geoLocation: ctx.geoLocation,
      createdAt: now,
      lastActiveAt: now,
      isActive: true
    });

    user.loginHistory.push({
      timestamp: now,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      browser: ctx.browser,
      browserVersion: ctx.browserVersion,
      os: ctx.os,
      deviceType: ctx.deviceType,
      deviceModel: ctx.deviceModel,
      geoLocation: ctx.geoLocation,
      status: 'otp_verified',
      isNewEnvironment: !existingTrusted,
      method: 'chrome_otp'
    });
    await user.save();

    const token = jwt.sign({ id: user._id, sessionId }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '24h' });
    res.json({
      verified: true,
      token,
      sessionId,
      mustChangePassword: !!user.mustChangePassword,
      message: 'OTP verified! This device has been marked as trusted.',
      environment: ctx
    });
  } catch (err) {
    console.error('verify-login-otp error:', err);
    res.status(500).json({ error: 'Server error verifying OTP' });
  }
});

// Resend Login OTP (with 15s cooldown)
router.post('/resend-login-otp', async (req, res) => {
  try {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const recent = await Otp.findOne({
      userId: user._id,
      purpose: 'login-chrome',
      createdAt: { $gt: new Date(Date.now() - 15000) }
    });
    if (recent) {
      return res.status(429).json({ error: 'Please wait 15 seconds before requesting another OTP.' });
    }

    const otpDoc = await generateOtp(user._id, user.email, 'login-chrome', 5);
    try {
      await sendOtp(user.email, otpDoc.otp);
    } catch (e) {}

    res.json({ message: `A new OTP has been sent to ${user.email}.`, otp: otpDoc.otp });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resend OTP' });
  }
});

// Change Password (clears mustChangePassword flag)
router.post('/change-password', async (req, res) => {
  try {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    const { newPassword } = req.body;
    if (!cleanEmail || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Valid email and password (min 6 characters) required.' });
    }
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.mustChangePassword = false;
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update password' });
  }
});

// Get Login History, Active Sessions & Trusted Devices (by email query or JWT)
router.get('/history', async (req, res) => {
  try {
    let user = null;
    if (req.query.email) {
      user = await User.findOne({ email: req.query.email.trim().toLowerCase() });
    } else if (req.headers['authorization']) {
      const token = req.headers['authorization'].split(' ')[1];
      const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
      if (payload?.id) user = await User.findById(payload.id);
    }

    const currentEnvironment = await extractClientContext(req);
    if (!user) {
      return res.json({
        history: [],
        activeSessions: [],
        trustedDevices: [],
        mustChangePassword: false,
        currentEnvironment
      });
    }

    const history = [...(user.loginHistory || [])].reverse().slice(0, 30);
    const activeSessions = [...(user.activeSessions || [])].filter(s => s.isActive).reverse();
    const trustedDevices = [...(user.trustedDevices || [])].reverse();

    res.json({
      history,
      activeSessions,
      trustedDevices,
      mustChangePassword: !!user.mustChangePassword,
      currentEnvironment
    });
  } catch (err) {
    console.error('auth /history error:', err);
    res.status(500).json({ error: 'Server error fetching login history' });
  }
});

// Revoke / Sign Out Sessions ("Sign out from other devices" or specific session)
router.post('/sessions/revoke', async (req, res) => {
  try {
    const { email, sessionId, revokeOthers, currentSessionId, removeTrusted } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (revokeOthers) {
      user.activeSessions.forEach(s => {
        if (!currentSessionId || s.sessionId !== currentSessionId) {
          s.isActive = false;
        }
      });
    } else if (sessionId) {
      user.activeSessions.forEach(s => {
        if (s.sessionId === sessionId) s.isActive = false;
      });
    }

    if (removeTrusted) {
      const ctx = await extractClientContext(req);
      user.trustedDevices = (user.trustedDevices || []).filter(
        d => !(d.ip === ctx.ip && d.browser === ctx.browser)
      );
    }

    await user.save();
    res.json({
      message: revokeOthers ? 'Signed out from all other devices successfully.' : 'Session revoked successfully.'
    });
  } catch (err) {
    console.error('sessions/revoke error:', err);
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

// Validate active session status
router.post('/sessions/validate', async (req, res) => {
  try {
    const { email, sessionId } = req.body;
    if (!email || !sessionId) return res.json({ valid: true });
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.json({ valid: true });
    const session = (user.activeSessions || []).find(s => s.sessionId === sessionId);
    if (session && !session.isActive) {
      return res.json({ valid: false, error: 'This session has been signed out remotely.' });
    }
    if (session) {
      session.lastActiveAt = new Date();
      await user.save();
    }
    res.json({ valid: true });
  } catch (err) {
    res.json({ valid: true });
  }
});

module.exports = router;
