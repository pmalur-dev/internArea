const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const UserSchema = new Schema({
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  otpSecret: { type: String },
  loginHistory: [{
    timestamp: Date,
    ip: String,
    userAgent: String,
    browser: String,
    browserVersion: String,
    os: String,
    deviceType: String,
    deviceModel: String,
    geoLocation: String
  }],
  language: { type: String, enum: ['en','es','hi','pt','zh','fr'], default: 'en' },
  subscriptionStatus: { type: String, enum: ['free','bronze','silver','gold'], default: 'free' },
  applicationQuota: { type: Number, default: 1 }, // will be set per plan
  quotaResetDate: { type: Date },
  trustedDevices: [{ ip: String, userAgent: String, addedAt: Date }],
  // additional fields for OTP lockout etc.
  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date },
  // resume defaults
  defaultResume: { type: Schema.Types.ObjectId, ref: 'Resume' },
  // password reset flag
  mustChangePassword: { type: Boolean, default: false },
  phoneNumber: { type: String },
  lastPasswordResetRequest: { type: Date },
  applicationsUsed: { type: Number, default: 0 },
  subscriptionRenewalDate: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
