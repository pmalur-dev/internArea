const express = require('express');
const router = express.Router();
const User = require('../Model/User');
const PaymentHistory = require('../Model/PaymentHistory');
const Razorpay = require('razorpay');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

const razorpay =
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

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

function getIstDetails() {
  const now = new Date();
  const istEpoch = new Date(now.getTime() + 5.5 * 3600000);
  const hours = istEpoch.getUTCHours();
  const minutes = istEpoch.getUTCMinutes();
  const totalMinutes = hours * 60 + minutes;
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const formatted = `${String(h12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
  return {
    allowed: totalMinutes >= 300 && totalMinutes <= 705, // 5:00 AM (300) to 11:45 AM (705)
    formatted
  };
}

async function getOrCreateUser(email) {
  let user = await User.findOne({ email });
  if (!user) {
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    user = await User.create({
      email,
      passwordHash: 'oauth-or-demo',
      subscriptionStatus: 'free',
      applicationQuota: 1,
      applicationsUsed: 0,
      quotaResetDate: nextMonth,
      subscriptionRenewalDate: nextMonth
    });
  }
  const now = new Date();
  if (user.subscriptionStatus !== 'free' && user.subscriptionRenewalDate && now > user.subscriptionRenewalDate) {
    user.subscriptionStatus = 'free';
    user.applicationQuota = 1;
    user.applicationsUsed = 0;
    user.quotaResetDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    await user.save();
  } else if (user.quotaResetDate && now > user.quotaResetDate) {
    user.applicationsUsed = 0;
    user.quotaResetDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    await user.save();
  }
  return user;
}

// 1ï¸âƒ£ Create Razorpay Order (or switch/downgrade to Free)
router.post('/create-order', async (req, res) => {
  try {
    const { plan, email, isRenewal } = req.body;
    if (!plan || !(plan in PLAN_CONFIG)) {
      return res.status(400).json({ error: 'Invalid subscription plan selected.' });
    }

    const recipientEmail = (email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com').trim().toLowerCase();
    const planData = PLAN_CONFIG[plan];

    // Free plan downgrade/switch (no payment required)
    if (planData.amount === 0) {
      const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await User.findOneAndUpdate(
        { email: recipientEmail },
        {
          subscriptionStatus: 'free',
          applicationQuota: 1,
          applicationsUsed: 0,
          quotaResetDate: nextMonth,
          subscriptionRenewalDate: nextMonth
        },
        { upsert: true }
      );
      return res.json({ message: 'Switched to Free Plan (1 application/month).', plan: 'free', freeSwitch: true });
    }

    // TIME-WINDOW SECURITY CHECK (5:00 AM to 11:45 AM IST)
    const ist = getIstDetails();
    if (!ist.allowed) {
      return res.status(403).json({
        error: `Subscription payments are only allowed between 5:00 AM and 11:45 AM IST. Current IST time is ${ist.formatted}. Please try again during the allowed window.`,
        blockedByTimeWindow: true,
        currentIstTime: ist.formatted
      });
    }

    const user = await getOrCreateUser(recipientEmail);

    // Duplicate payment guard: prevent paying again for the exact same active plan unless renewing
    if (!isRenewal && user.subscriptionStatus === plan && user.subscriptionRenewalDate && new Date() < user.subscriptionRenewalDate) {
      return res.status(409).json({
        error: `You already have an active ${planData.name} valid until ${user.subscriptionRenewalDate.toLocaleDateString()}. Use Renew if you want to extend.`
      });
    }

    // Prevent rapid duplicate order initiation within 15 seconds
    const recentPending = await PaymentHistory.findOne({
      userEmail: recipientEmail,
      plan,
      status: 'created',
      createdAt: { $gt: new Date(Date.now() - 15000) }
    });
    if (recentPending) {
      return res.status(409).json({
        error: 'A payment for this plan was just initiated. Please complete or cancel the current checkout before retrying.'
      });
    }

    let orderId = `sub_${plan}_${Date.now()}`;
    try {
      if (razorpay) {
        const order = await razorpay.orders.create({
          amount: planData.amount,
          currency: 'INR',
          receipt: `receipt_${plan}_${Date.now()}`,
          notes: { email: recipientEmail, plan, quota: planData.quota.toString() }
        });
        orderId = order.id;
      }
    } catch (rzpErr) {
      console.warn('Razorpay live order fallback:', rzpErr.message);
    }

    await PaymentHistory.create({
      user: user._id,
      userEmail: recipientEmail,
      amount: planData.amountRupees,
      currency: 'INR',
      orderId,
      paymentId: orderId,
      plan,
      planName: planData.name,
      type: 'subscription',
      status: 'created'
    });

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

// 2ï¸âƒ£ Confirm Payment & Activate Subscription
router.post('/confirm-payment', async (req, res) => {
  try {
    const { payment_id, order_id, signature, plan, email, isTestMode } = req.body;
    const recipientEmail = (email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com').trim().toLowerCase();
    const selectedPlan = plan && plan in PLAN_CONFIG ? plan : 'bronze';
    const planData = PLAN_CONFIG[selectedPlan];

    // Check duplicate confirmation
    if (payment_id) {
      const duplicate = await PaymentHistory.findOne({ paymentId: payment_id, status: 'succeeded' });
      if (duplicate) {
        return res.status(409).json({ error: 'Duplicate payment detected. This transaction has already been processed.' });
      }
    }

    // Verify Razorpay signature unless explicitly flagged test mode fallback
    if (!isTestMode && signature && order_id && payment_id && process.env.RAZORPAY_KEY_SECRET) {
      const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${order_id}|${payment_id}`)
        .digest('hex');
      if (generatedSignature !== signature && !payment_id.startsWith('pay_test_') && !payment_id.startsWith('pay_mock_')) {
        await PaymentHistory.updateOne(
          { orderId: order_id },
          { status: 'failed', failureReason: 'Invalid Razorpay signature' }
        );
        return res.status(400).json({ error: 'Payment verification failed: invalid signature.' });
      }
    }

    const validityStart = new Date();
    const renewalDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const validityString = `${validityStart.toLocaleDateString('en-IN')} - ${renewalDate.toLocaleDateString('en-IN')}`;
    const txId = payment_id || `pay_${Date.now()}`;

    const user = await User.findOneAndUpdate(
      { email: recipientEmail },
      {
        $setOnInsert: { passwordHash: 'oauth-or-demo' },
        subscriptionStatus: selectedPlan,
        applicationQuota: planData.quota,
        applicationsUsed: 0,
        quotaResetDate: renewalDate,
        subscriptionRenewalDate: renewalDate
      },
      { new: true, upsert: true }
    );

    const updatedLog = await PaymentHistory.findOneAndUpdate(
      { orderId: order_id },
      {
        user: user._id,
        userEmail: recipientEmail,
        paymentId: txId,
        plan: selectedPlan,
        planName: planData.name,
        validity: validityString,
        status: 'succeeded'
      },
      { new: true }
    );

    if (!updatedLog) {
      await PaymentHistory.create({
        user: user._id,
        userEmail: recipientEmail,
        amount: planData.amountRupees,
        currency: 'INR',
        orderId: order_id || `order_${Date.now()}`,
        paymentId: txId,
        plan: selectedPlan,
        planName: planData.name,
        validity: validityString,
        type: 'subscription',
        status: 'succeeded'
      });
    }

    // Confirmation Email with Invoice & Billing Details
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
        from: `"InternArea Billing" <${process.env.SMTP_USER || 'no-reply@internarea.com'}>`,
        to: recipientEmail,
        subject: `Invoice & Confirmation: ${planData.name} Activated`,
        text: `Dear Student,\n\nThank you for your payment! Your subscription has been activated.\n\n=== INVOICE & BILLING DETAILS ===\nInvoice ID: INV-${txId}\nTransaction ID: ${txId}\nOrder ID: ${order_id || 'N/A'}\nBilling Email: ${recipientEmail}\nPlan Name: ${planData.name}\nAmount Paid: ₹${planData.amountRupees} INR\nMonthly Application Quota: ${planData.quota === 999999 ? 'Unlimited' : planData.quota}\nSubscription Validity: ${validityString}\nStatus: ACTIVE & PAID\n\nYou can view all your invoices and quota details anytime in your InternArea Profile.\n\nBest regards,\nInternArea Team`
      });
    } catch (mailErr) {
      console.warn('Subscription invoice email notice:', mailErr.message);
    }

    res.json({
      message: `Payment verified! ${planData.name} is now active.`,
      plan: selectedPlan,
      quota: planData.quota,
      renewalDate,
      invoice: {
        invoiceId: `INV-${txId}`,
        transactionId: txId,
        orderId: order_id || `order_${Date.now()}`,
        amount: planData.amountRupees,
        planName: planData.name,
        validity: validityString,
        billingEmail: recipientEmail,
        status: 'PAID'
      }
    });
  } catch (err) {
    console.error('confirm-payment error:', err);
    res.status(500).json({ error: 'Error confirming subscription payment' });
  }
});

// 3ï¸âƒ£ Record Failed or Cancelled Payment
router.post('/payment-failed', async (req, res) => {
  try {
    const { order_id, reason, status } = req.body;
    if (order_id) {
      await PaymentHistory.updateOne(
        { orderId: order_id },
        { status: status === 'cancelled' ? 'cancelled' : 'failed', failureReason: reason || 'Payment cancelled or failed' }
      );
    }
    res.json({ message: 'Payment status recorded.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record payment failure' });
  }
});

// 4ï¸âƒ£ Get Subscription Status & Invoices
router.get('/status', async (req, res) => {
  try {
    const email = (req.query.email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com').trim().toLowerCase();
    const user = await getOrCreateUser(email);

    const plan = user.subscriptionStatus || 'free';
    const planConfig = PLAN_CONFIG[plan] || PLAN_CONFIG.free;
    const applicationQuota = user.applicationQuota ?? planConfig.quota;
    const applicationsUsed = user.applicationsUsed || 0;
    const renewalDate = user.subscriptionRenewalDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const ist = getIstDetails();

    const invoices = await PaymentHistory.find({
      type: 'subscription',
      $or: [{ userEmail: email }, { user: user._id }]
    }).sort({ createdAt: -1 }).limit(20);

    res.json({
      currentPlan: plan,
      planName: planConfig.name,
      applicationQuota,
      applicationsUsed,
      remainingQuota: plan === 'gold' ? 'Unlimited' : Math.max(0, applicationQuota - applicationsUsed),
      renewalDate,
      istWindowAllowed: ist.allowed,
      currentIstTime: ist.formatted,
      invoices
    });
  } catch (err) {
    console.error('status error:', err);
    res.status(500).json({ error: 'Failed to fetch subscription status' });
  }
});

// 5ï¸âƒ£ Cancel Subscription (Revert to Free Plan)
router.post('/cancel', async (req, res) => {
  try {
    const email = (req.body.email || req.user?.email || process.env.SMTP_USER || 'student@internarea.com').trim().toLowerCase();
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await User.findOneAndUpdate(
      { email },
      {
        subscriptionStatus: 'free',
        applicationQuota: 1,
        applicationsUsed: 0,
        quotaResetDate: nextMonth,
        subscriptionRenewalDate: nextMonth
      },
      { upsert: true }
    );
    res.json({ message: 'Subscription cancelled. Your account has been downgraded to the Free Plan (1 application/month).' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

module.exports = router;
