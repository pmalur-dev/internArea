const User = require('../Model/User');
const Otp = require('../Model/Otp');
const { generateOtp, verifyOtp } = require('../utils/otp');
const { sendOtp } = require('../utils/mailer');

// Middleware to enforce extra login security rules after JWT auth
module.exports = async (req, res, next) => {
  try {
    const user = req.user;
    const ua = req.headers['user-agent'] || '';
    const ip = req.ip;
    const now = new Date();

    // Mobile time‑window rule (10:00‑13:00 IST)
    if (/Mobile|Android|iPhone/i.test(ua)) {
      const istHour = now.getUTCHours() + 5.5; // rough conversion
      const hour = Math.floor(istHour);
      if (hour < 10 || hour >= 13) {
        return res.status(403).json({ error: 'Mobile login allowed only between 10:00 and 13:00 IST' });
      }
    }

    // Chrome OTP rule – if Chrome and not a trusted device, require OTP
    if (/Chrome/i.test(ua)) {
      const isTrusted = user.trustedDevices && user.trustedDevices.some(d => d.ip === ip && d.userAgent === ua);
      if (!isTrusted) {
        // Check if an OTP was already sent and is still valid
        const existing = await Otp.findOne({ userId: user._id, purpose: 'login-chrome', verified: false, expiresAt: { $gt: now } });
        if (!existing) {
          const otpDoc = await generateOtp(user._id, user.email, 'login-chrome');
          await sendOtp(user.email, 'Login OTP', `Your login OTP is ${otpDoc.otp}`);
          return res.status(401).json({ error: 'OTP sent to email for Chrome login verification' });
        }
        // If OTP sent but not verified, ask for verification
        return res.status(401).json({ error: 'Please verify OTP for Chrome login' });
      }
    }

    // Proceed – record login (already done in auth middleware)
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error in loginRules' });
  }
};
