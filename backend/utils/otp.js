const Otp = require('../Model/Otp');
const crypto = require('crypto');

// Generate a 6‑digit numeric OTP, store it with an expiry (default 5 min)
const generateOtp = async (userId, email, purpose, ttlMinutes = 5) => {
  const otp = (Math.floor(100000 + Math.random() * 900000)).toString();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  const doc = await Otp.create({ userId, email, otp, purpose, expiresAt, attempts: 0, verified: false });
  return doc; // return the full document for caller to access otp etc.
};

// Verify an OTP for a given purpose
const verifyOtp = async (userId, otp, purpose) => {
  const record = await Otp.findOne({ userId, otp, purpose, verified: false });
  if (!record) return { ok: false, msg: 'Invalid OTP' };
  if (record.expiresAt < new Date()) return { ok: false, msg: 'OTP expired' };
  // increase attempts
  record.attempts += 1;
  if (record.attempts > 5) {
    await record.save();
    return { ok: false, msg: 'Too many attempts' };
  }
  record.verified = true;
  await record.save();
  return { ok: true };
};

module.exports = { generateOtp, verifyOtp };
