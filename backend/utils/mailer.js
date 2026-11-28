const axios = require('axios');

const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Determine whether Resend testing mode is enabled.
 * - RESEND_MODE=testing -> always testing mode (uses RESEND_TEST_EMAIL, allows onboarding@resend.dev)
 * - RESEND_MODE=production -> always strict production mode
 * - Unset RESEND_MODE -> testing mode only outside production when RESEND_TEST_EMAIL is set
 */
function getResendConfig() {
  const explicitMode = (process.env.RESEND_MODE || '').trim().toLowerCase();
  const isNodeProduction = process.env.NODE_ENV === 'production';

  let mode = 'production';
  if (explicitMode === 'testing') {
    mode = 'testing';
  } else if (explicitMode === 'production') {
    mode = 'production';
  } else if (!isNodeProduction && process.env.RESEND_TEST_EMAIL) {
    mode = 'testing';
  }

  const from = (process.env.RESEND_FROM_EMAIL || '').trim() || 'onboarding@resend.dev';
  const testRecipient = (process.env.RESEND_TEST_EMAIL || '').trim().toLowerCase();

  return { mode, from, testRecipient };
}

/**
 * Resolve delivery target according to active mode.
 * Production mode never uses RESEND_TEST_EMAIL and always sends to requestedRecipient.
 */
function resolveDeliveryTarget(requestedRecipient, config) {
  if (config.mode === 'testing') {
    if (!config.testRecipient) {
      throw new Error(
        'Resend testing mode requires RESEND_TEST_EMAIL to be set to your verified Resend account email.'
      );
    }
    return {
      deliveredTo: config.testRecipient,
      redirectedForDev: config.testRecipient !== requestedRecipient,
    };
  }

  return {
    deliveredTo: requestedRecipient,
    redirectedForDev: false,
  };
}

/**
 * Send a transactional email via the Resend HTTPS API.
 * Throws a sanitized Error on configuration or delivery failures.
 */
const sendEmail = async ({ to, subject, text, html }) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('Email service is not configured (missing RESEND_API_KEY).');
  }

  const requestedRecipient = (to || '').trim().toLowerCase();
  if (!requestedRecipient) {
    throw new Error('Recipient email address is required.');
  }

  const config = getResendConfig();

  if (config.mode === 'production' && /onboarding@resend\.dev/i.test(config.from)) {
    throw new Error(
      'Production email sender requires a verified custom domain in RESEND_FROM_EMAIL (cannot send external emails from onboarding@resend.dev).'
    );
  }

  const { deliveredTo, redirectedForDev } = resolveDeliveryTarget(requestedRecipient, config);

  try {
    const response = await axios.post(
      RESEND_API_URL,
      {
        from: config.from,
        to: [deliveredTo],
        subject,
        text,
        ...(html ? { html } : {}),
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

    return {
      ...response.data,
      mode: config.mode,
      deliveredTo,
      redirectedForDev,
    };
  } catch (err) {
    const apiMessage =
      err.response?.data?.message ||
      err.response?.data?.error ||
      err.message ||
      'Email provider request failed';

    if (/only send testing emails to your own email/i.test(apiMessage)) {
      throw new Error(
        'Resend sandbox limit: Set RESEND_MODE=testing with your verified RESEND_TEST_EMAIL for testing, or verify a custom domain at resend.com/domains for production.'
      );
    }

    throw new Error(`Email delivery failed: ${apiMessage}`);
  }
};

/**
 * Send a verification OTP email via Resend HTTPS API.
 * Never logs the OTP value or API key.
 */
const sendOtp = async (to, otp) => {
  return sendEmail({
    to,
    subject: 'Your InternArea Verification Code',
    text: `Your InternArea verification code is ${otp}. It expires in 5 minutes. Do not share this code with anyone.`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #111827; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #2563EB; margin-bottom: 8px;">InternArea Verification Code</h2>
        <p style="font-size: 14px; line-height: 1.5;">Use the following 6-digit OTP to verify your identity:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 12px 16px; background: #F3F4F6; border-radius: 8px; display: inline-block; margin: 12px 0;">
          ${otp}
        </div>
        <p style="font-size: 12px; color: #6B7280;">This code expires in 5 minutes. If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
};

module.exports = { sendOtp, sendEmail, getResendConfig };
