const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PaymentHistorySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  userEmail: { type: String },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  orderId: { type: String },
  paymentId: { type: String },
  plan: { type: String },
  planName: { type: String },
  validity: { type: String },
  type: { type: String, enum: ['subscription', 'resume'], required: true },
  status: { type: String, enum: ['created', 'succeeded', 'failed', 'cancelled'], default: 'created' },
  failureReason: { type: String },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('PaymentHistory', PaymentHistorySchema);
