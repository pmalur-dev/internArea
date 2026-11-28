const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Log each language change request and verification
const LanguageChangeLogSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  userEmail: { type: String },
  from: { type: String, required: true },
  to: { type: String, required: true },
  requestedAt: { type: Date, default: Date.now },
  verified: { type: Boolean, default: false },
  verifiedAt: { type: Date },
  ip: String,
  userAgent: String,
  browser: String,
  os: String,
  device: String
});

module.exports = mongoose.model('LanguageChangeLog', LanguageChangeLogSchema);
