const Otp = require('../Model/Otp');
const crypto = require('crypto');

// Generate a 6-digit numeric OTP, store it with an expiry (default 5 min)
const generateOtp = async (userId, email, purpose, ttlMinutes = 5) => {
  const otp = crypto.randomInt(100000, 1000000).toString();
  const normalizedEmail = email ? email.trim().toLowerCase() : email;
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  const doc = await Otp.create({
    userId,
    email: normalizedEmail,
    otp,
    purpose,
    expiresAt,
    attempts: 0,
    verified: false,
  });
  return doc;
};

// Verify an OTP for a given purpose (optionally scoped to recipient email)
const verifyOtp = async (userId, otp, purpose, email = null) => {
  const cleanOtp = String(otp || '').trim();
  if (!cleanOtp) {
    return { ok: false, msg: 'OTP is required' };
  }

  const query = { userId, purpose, verified: false };
  if (email) {
    query.email = email.trim().toLowerCase();
  }

  const record = await Otp.findOne(query).sort({ createdAt: -1 });
  if (!record) return { ok: false, msg: 'Invalid or expired OTP' };
  if (record.expiresAt < new Date()) return { ok: false, msg: 'OTP expired' };
  if (record.attempts >= 5) return { ok: false, msg: 'Too many attempts' };

  if (record.otp !== cleanOtp) {
    record.attempts += 1;
    await record.save();
    if (record.attempts >= 5) {
      return { ok: false, msg: 'Too many attempts' };
    }
    return { ok: false, msg: 'Invalid OTP' };
  }

  record.verified = true;
  await record.save();
  return { ok: true };
};

module.exports = { generateOtp, verifyOtp };
