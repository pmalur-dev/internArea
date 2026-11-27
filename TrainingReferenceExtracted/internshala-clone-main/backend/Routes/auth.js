// Auth routes: registration, login with password hashing, OTP verification, password reset
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const speakeasy = require('speakeasy');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const User = require('../Model/User');
let jwt;
try {
  jwt = require('jsonwebtoken');
} catch (e) {
  console.warn('jsonwebtoken not installed – using fallback');
  jwt = {
    sign: (payload, secret, opts) => Buffer.from(JSON.stringify({ payload, opts })).toString('base64'),
    verify: (token, secret) => {
      try {
        return JSON.parse(Buffer.from(token, 'base64').toString()).payload;
      } catch { return null; }
    }
  };
}
require('dotenv').config();
const jwtAuth = require('../middleware/auth');

// Register a new user
router.post(
  '/register',
  [
    body('email').isEmail(),
    body('password').isLength({ min: 6 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password } = req.body;
    try {
      const existing = await User.findOne({ email });
      if (existing) return res.status(409).json({ error: 'User already exists' });
      const passwordHash = await bcrypt.hash(password, 10);
      const otpSecret = speakeasy.generateSecret({ length: 20 }).base32;
      const user = new User({ email, passwordHash, otpSecret });
      await user.save();
      res.status(201).json({ message: 'User registered' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Login - verifies password, then OTP (if provided)
router.post(
  '/login',
  [
    body('email').isEmail(),
    body('password').exists(),
    body('otp').optional().isString()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password, otp } = req.body;
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(401).json({ error: 'Invalid credentials' });

      // Check for lockout
      if (user.lockUntil && user.lockUntil > Date.now()) {
        return res.status(403).json({ error: 'Account locked. Try later.' });
      }

      const passwordMatch = await bcrypt.compare(password, user.passwordHash);
      if (!passwordMatch) {
        user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
        if (user.failedLoginAttempts >= 5) {
          user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        await user.save();
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Reset failed attempts on success
      user.failedLoginAttempts = 0;
      user.lockUntil = undefined;
      await user.save();

      // If OTP supplied, verify it
      if (otp) {
        const verified = speakeasy.totp.verify({
          secret: user.otpSecret,
          encoding: 'base32',
          token: otp
        });
        if (!verified) return res.status(401).json({ error: 'Invalid OTP' });
      }

      // Record login history
      user.loginHistory.push({
        timestamp: new Date(),
        ip: req.ip,
        userAgent: req.headers['user-agent']
      });
      await user.save();

      const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '1h' });
      res.json({ message: 'Login successful', token });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Verify OTP separately (useful for MFA flow)
router.post(
  '/verify-otp',
  [body('email').isEmail(), body('otp').isString()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, otp } = req.body;
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ error: 'User not found' });
      const verified = speakeasy.totp.verify({
        secret: user.otpSecret,
        encoding: 'base32',
        token: otp
      });
      if (!verified) return res.status(401).json({ error: 'Invalid OTP' });
      res.json({ message: 'OTP verified' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Forgot password – generate reset token (no email send for simplicity)
router.post(
  '/forgot',
  [body('email').isEmail()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email } = req.body;
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ error: 'User not found' });
      const token = crypto.randomBytes(32).toString('hex');
      user.resetToken = token;
      user.resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      res.json({ message: 'Reset token generated', token });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Reset password using token
router.post(
  '/reset',
  [
    body('email').isEmail(),
    body('token').isString(),
    body('newPassword').isLength({ min: 6 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, token, newPassword } = req.body;
    try {
      const user = await User.findOne({ email, resetToken: token });
      if (!user) return res.status(400).json({ error: 'Invalid token' });
      if (user.resetTokenExpiry < new Date()) return res.status(400).json({ error: 'Token expired' });
      const passwordHash = await bcrypt.hash(newPassword, 10);
      user.passwordHash = passwordHash;
      user.resetToken = undefined;
      user.resetTokenExpiry = undefined;
      await user.save();
      res.json({ message: 'Password reset successful' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Get login history (protected)
router.get('/history', jwtAuth, async (req, res) => {
  try {
    const history = req.user.loginHistory.map(entry => ({
      timestamp: entry.timestamp,
      ip: entry.ip,
      userAgent: entry.userAgent
    }));
    res.json({ history });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
