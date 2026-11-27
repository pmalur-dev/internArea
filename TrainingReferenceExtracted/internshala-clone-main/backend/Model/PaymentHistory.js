const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PaymentHistorySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  paymentId: { type: String }, // Stripe or Razorpay payment identifier
  plan: { type: String }, // e.g., 'bronze', 'resume', etc.
  type: { type: String, enum: ['subscription', 'resume'], required: true },
  status: { type: String, enum: ['created','succeeded','failed'], default: 'created' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('PaymentHistory', PaymentHistorySchema);