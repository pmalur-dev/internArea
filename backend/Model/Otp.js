const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const OtpSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  email: { type: String },
  mobile: { type: String },
  otp: { type: String, required: true },
  purpose: { type: String, required: true }, // e.g., 'lang-fr', 'resume', 'reset', 'login-chrome', 'new-device'
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  verified: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Otp', OtpSchema);
