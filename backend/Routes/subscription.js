// Subscription routes with Stripe integration
const express = require('express');
const router = express.Router();
// Stripe secret key must be set in .env as STRIPE_SECRET_KEY
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// ---------------------------------------------------------------
// 1️⃣ Create a Checkout Session (subscription)
// ---------------------------------------------------------------
// Expected body: { priceId: string, successUrl: string, cancelUrl: string, userId?: string }
router.post('/create-session', async (req, res) => {
  try {
    const { priceId, successUrl, cancelUrl, userId } = req.body;
    if (!priceId || !successUrl || !cancelUrl) {
      return res.status(400).json({ error: 'priceId, successUrl and cancelUrl are required' });
    }
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: successUrl + '?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: cancelUrl,
      // Attach user identifier so you can mark them premium in the webhook
      metadata: userId ? { userId } : undefined,
    });
    res.json({ url: session.url });
  } catch (err) {
    console.error('Stripe session creation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------
// 2️⃣ Webhook endpoint (raw body for signature verification)
// ---------------------------------------------------------------
router.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('⚠️ Webhook signature verification failed.', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle relevant event types
  switch (event.type) {
    case 'checkout.session.completed':
      const session = event.data.object;
      // Here you would lookup the user by session.metadata.userId and mark them premium
      console.log('🟢 Checkout session completed for', session.id);
      break;
    // Add other event types as needed
    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  // Acknowledge receipt of the event
  res.json({ received: true });
});

module.exports = router;
