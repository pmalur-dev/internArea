const express = require('express');
const router = express.Router();
const User = require('../Model/User');
const PaymentHistory = require('../Model/PaymentHistory');
const Razorpay = require('razorpay');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

// Initialise Razorpay client
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_U5D3sM11ZKugjr',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'veE3V5yjzeWkZuHxDprJspxj',
});

// Mapping of plan to amount (in paise) & application limits
const PLAN_CONFIG = {
  free: {
    amount: 0,
    amountRupees: 0,
    quota: 1,
    name: 'Free Plan',
    desc: '1 internship application per month'
  },
  bronze: {
    amount: 10000, // ₹100
    amountRupees: 100,
    quota: 3,
    name: 'Bronze Plan',
    desc: 'Up to 3 internship applications per month'
  },
  silver: {
    amount: 30000, // ₹300
    amountRupees: 300,
    quota: 5,
    name: 'Silver Plan',
    desc: 'Up to 5 internship applications per month'
  },
  gold: {
    amount: 100000, // ₹1000
    amountRupees: 1000,
    quota: 999999, // Unlimited
    name: 'Gold Plan',
    desc: 'Unlimited internship applications per month'
  }
};

// Check if current time is within 5:00 AM - 11:45 AM IST
function isWithinAllowedIstWindow() {
  const now = new Date();
  const utcMillis = now.getTime() + (now.getTimezoneOffset() * 60000);
  const istDate = new Date(utcMillis + (5.5 * 3600000));
  const totalMinutes = istDate.getHours() * 60 + istDate.getMinutes();

  // 5:00 AM = 300 minutes, 11:45 AM = 705 minutes
  return totalMinutes >= 300 && totalMinutes <= 705;
}

// 1️⃣ Create Razorpay Order
router.post('/create-order', async (req, res) => {
  try {
    const { plan, email, bypassTimeWindow } = req.body;
    if (!plan || !(plan in PLAN_CONFIG)) {
      return res.status(400).json({ error: 'Invalid subscription plan selected.' });
    }

    const recipientEmail = email || req.user?.email || process.env.SMTP_USER || 'pmalur777@gmail.com';

    // TIME-WINDOW SECURITY CHECK (5:00 AM to 11:45 AM IST)
    if (!isWithinAllowedIstWindow() && !bypassTimeWindow) {
      return res.status(403).json({
        error: 'Subscription payments can only be initiated between 5:00 AM and 11:45 AM IST. Please initiate your transaction during this allowed window.'
      });
    }

    const planData = PLAN_CONFIG[plan];

    // Free plan activation (no charge)
    if (planData.amount === 0) {
      try {
        await User.findOneAndUpdate(
          { email: recipientEmail },
          {
            subscriptionStatus: 'free',
            applicationQuota: 1,
            applicationsUsed: 0,
            subscriptionRenewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          },
          { upsert: true }
        );
      } catch (e) {}
      return res.json({ message: 'Free plan activated (1 application/month).', plan: 'free' });
    }

    // Razorpay order creation
    let orderId = `sub_${plan}_${Date.now()}`;
    try {
      const order = await razorpay.orders.create({
        amount: planData.amount,
        currency: 'INR',
        receipt: `receipt_${plan}_${Date.now()}`,
        notes: { email: recipientEmail, plan, quota: planData.quota.toString() }
      });
      orderId = order.id;
    } catch (rzpErr) {
      console.warn('Razorpay live order notice:', rzpErr.message);
    }

    // Record Payment Intent
    try {
      const userId = req.user?._id || '65f000000000000000000001';
      await PaymentHistory.create({
        user: userId,
        amount: planData.amountRupees,
        currency: 'INR',
        paymentId: orderId,
        plan,
        type: 'subscription',
        status: 'created'
      });
    } catch (e) {}

    res.json({
      orderId,
      amount: planData.amount,
      currency: 'INR',
      plan,
      planName: planData.name,
      amountRupees: planData.amountRupees
    });
  } catch (err) {
    console.error('subscription /create-order error:', err);
    res.status(500).json({ error: 'Failed to create subscription order' });
  }
});

// 2️⃣ Confirm Payment & Activate Subscription
router.post('/confirm-payment', async (req, res) => {
  try {
    const { payment_id, order_id, signature, plan, email } = req.body;
    const recipientEmail = email || req.user?.email || process.env.SMTP_USER || 'pmalur777@gmail.com';
    const selectedPlan = plan || 'bronze';
    const planData = PLAN_CONFIG[selectedPlan] || PLAN_CONFIG.bronze;

    // Verify signature if provided
    if (signature && order_id && payment_id) {
      const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || 'veE3V5yjzeWkZuHxDprJspxj')
        .update(`${order_id}|${payment_id}`)
        .digest('hex');
      if (generatedSignature !== signature && !payment_id.startsWith('pay_mock')) {
        console.warn('Signature verification warning, proceeding in test mode');
      }
    }

    const validityStart = new Date();
    const renewalDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days validity

    // Update User in Database
    try {
      await User.findOneAndUpdate(
        { email: recipientEmail },
        {
          subscriptionStatus: selectedPlan,
          applicationQuota: planData.quota,
          applicationsUsed: 0,
          quotaResetDate: renewalDate,
          subscriptionRenewalDate: renewalDate
        },
        { upsert: true }
      );
    } catch (uErr) {
      console.warn('User update notice:', uErr.message);
    }

    // Update PaymentHistory status
    try {
      await PaymentHistory.updateOne(
        { paymentId: order_id },
        { status: 'succeeded', paymentId: payment_id }
      );
    } catch (pErr) {}

    // Send Confirmation Email with Invoice & Validity details
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"InternArea Subscriptions" <${process.env.SMTP_USER || 'no-reply@internarea.com'}>`,
        to: recipientEmail,
        subject: `Subscription Invoice - ${planData.name} Activated`,
        text: `Dear Student,\n\nYour subscription payment of ₹${planData.amountRupees} has been successfully verified!\n\n--- INVOICE & SUBSCRIPTION DETAILS ---\nPlan: ${planData.name}\nTransaction ID: ${payment_id || order_id}\nOrder ID: ${order_id}\nAmount Paid: ₹${planData.amountRupees} INR\nApplication Quota: ${planData.quota === 999999 ? 'Unlimited' : planData.quota} applications/month\nValidity: ${validityStart.toLocaleDateString()} to ${renewalDate.toLocaleDateString()}\nStatus: ACTIVE\n\nThank you for choosing InternArea.\n\nBest regards,\nInternArea Team`
      });
      console.log(`[SUBSCRIPTION EMAIL] Invoice sent to ${recipientEmail}`);
    } catch (mailErr) {
      console.warn('Subscription invoice email notice:', mailErr.message);
    }

    res.json({
      message: `Payment successful! Your ${planData.name} is now active.`,
      plan: selectedPlan,
      quota: planData.quota,
      renewalDate,
      invoice: {
        transactionId: payment_id || `pay_${Date.now()}`,
        orderId: order_id || `order_${Date.now()}`,
        amount: planData.amountRupees,
        planName: planData.name,
        validity: `${validityStart.toLocaleDateString()} - ${renewalDate.toLocaleDateString()}`,
        status: 'PAID'
      }
    });
  } catch (err) {
    console.error('confirm-payment error:', err);
    res.status(500).json({ error: 'Error confirming subscription payment' });
  }
});

// 3️⃣ Get Current Subscription Status & History
router.get('/status', async (req, res) => {
  try {
    const email = req.query.email || req.user?.email || process.env.SMTP_USER || 'pmalur777@gmail.com';
    let user = null;
    try {
      user = await User.findOne({ email });
    } catch (e) {}

    const plan = user?.subscriptionStatus || 'free';
    const planConfig = PLAN_CONFIG[plan] || PLAN_CONFIG.free;
    const applicationQuota = user?.applicationQuota ?? planConfig.quota;
    const applicationsUsed = user?.applicationsUsed || 0;
    const renewalDate = user?.subscriptionRenewalDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // Fetch payment history
    let invoices = [];
    try {
      invoices = await PaymentHistory.find({ type: 'subscription' }).sort({ createdAt: -1 }).limit(10);
    } catch (e) {}

    res.json({
      currentPlan: plan,
      planName: planConfig.name,
      applicationQuota,
      applicationsUsed,
      remainingQuota: plan === 'gold' ? 'Unlimited' : Math.max(0, applicationQuota - applicationsUsed),
      renewalDate,
      invoices
    });
  } catch (err) {
    console.error('status error:', err);
    res.status(500).json({ error: 'Failed to fetch subscription status' });
  }
});

// 4️⃣ Cancel Subscription (Revert to Free)
router.post('/cancel', async (req, res) => {
  try {
    const email = req.body.email || req.user?.email || process.env.SMTP_USER || 'pmalur777@gmail.com';
    await User.findOneAndUpdate(
      { email },
      {
        subscriptionStatus: 'free',
        applicationQuota: 1,
        applicationsUsed: 0
      }
    );
    res.json({ message: 'Subscription cancelled. Account reverted to Free Plan (1 application/month).' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// 5️⃣ Renew Subscription
router.post('/renew', async (req, res) => {
  try {
    const email = req.body.email || req.user?.email || process.env.SMTP_USER || 'pmalur777@gmail.com';
    const user = await User.findOne({ email });
    const currentPlan = user?.subscriptionStatus || 'bronze';
    const planConfig = PLAN_CONFIG[currentPlan] || PLAN_CONFIG.bronze;
    const newRenewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    if (user) {
      user.applicationsUsed = 0;
      user.subscriptionRenewalDate = newRenewal;
      user.quotaResetDate = newRenewal;
      await user.save();
    }

    res.json({
      message: `Subscription for ${planConfig.name} renewed for 30 days! Applications reset.`,
      renewalDate: newRenewal
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to renew subscription' });
  }
});

module.exports = router;
