const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PasswordResetLogSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  identifier: { type: String, required: true },
  method: { type: String, enum: ['email', 'sms'], default: 'email' },
  requestedAt: { type: Date, default: Date.now },
  verified: { type: Boolean, default: false },
  verifiedAt: { type: Date },
  ip: { type: String },
  userAgent: { type: String },
  browser: { type: String },
  os: { type: String },
  device: { type: String },
  status: { type: String, default: 'requested' }
});

module.exports = mongoose.model('PasswordResetLog', PasswordResetLogSchema);
