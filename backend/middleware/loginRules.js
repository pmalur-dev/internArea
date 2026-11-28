const Otp = require('../Model/Otp');
const { generateOtp } = require('../utils/otp');
const { sendOtp } = require('../utils/mailer');
const { extractClientContext, getIstTimeInfo } = require('../utils/clientInfo');

// Middleware to enforce dynamic environment-based login rules
module.exports = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) return next();

    const ctx = await extractClientContext(req);
    const ist = getIstTimeInfo();
    const now = new Date();

    // 1. Mobile time-window rule (10:00 AM - 1:00 PM IST)
    if (ctx.isMobile && !ist.isMobileWindowAllowed) {
      return res.status(403).json({
        error: `Mobile login is allowed only between 10:00 AM and 1:00 PM IST. Current IST time is ${ist.formatted}.`
      });
    }

    // 2. Google Chrome OTP rule – if Chrome and not a trusted device, require OTP
    if (ctx.isChrome) {
      const isTrusted = user.trustedDevices && user.trustedDevices.some(
        d => d.ip === ctx.ip && d.userAgent === ctx.userAgent
      );
      if (!isTrusted) {
        const existing = await Otp.findOne({
          userId: user._id,
          purpose: 'login-chrome',
          verified: false,
          expiresAt: { $gt: now }
        });
        if (!existing) {
          const otpDoc = await generateOtp(user._id, user.email, 'login-chrome');
          try {
            await sendOtp(user.email, otpDoc.otp);
          } catch (e) {}
          return res.status(401).json({
            requiresOtp: true,
            error: 'OTP sent to email for Google Chrome login verification'
          });
        }
        return res.status(401).json({
          requiresOtp: true,
          error: 'Please verify OTP for Google Chrome login'
        });
      }
    }

    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error in loginRules' });
  }
};
