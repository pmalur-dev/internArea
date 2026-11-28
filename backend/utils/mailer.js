const axios = require('axios');

const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Send a transactional email via the Resend HTTPS API.
 *
 * Modes:
 * - RESEND_TEST_MODE=true:
 *   Uses onboarding@resend.dev (or configured sender) and ONLY allows delivery
 *   to process.env.RESEND_TEST_EMAIL. All other recipients are rejected.
 * - RESEND_TEST_MODE disabled (false / unset):
 *   Production mode. Requires a verified custom domain in RESEND_FROM_EMAIL
 *   and sends directly to each user's requested email address.
 */
const sendEmail = async ({ to, subject, text, html }) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    const err = new Error('Email service is not configured (missing RESEND_API_KEY).');
    err.statusCode = 502;
    throw err;
  }

  const requestedRecipient = (to || '').trim().toLowerCase();
  if (!requestedRecipient) {
    const err = new Error('Recipient email address is required.');
    err.statusCode = 400;
    throw err;
  }

  const isTestMode = String(process.env.RESEND_TEST_MODE || '').trim().toLowerCase() === 'true';
  let from = (process.env.RESEND_FROM_EMAIL || '').trim();

  if (isTestMode) {
    from = from || 'onboarding@resend.dev';
    const allowedTestEmail = (process.env.RESEND_TEST_EMAIL || '').trim().toLowerCase();

    if (!allowedTestEmail) {
      const err = new Error(
        'RESEND_TEST_MODE=true requires RESEND_TEST_EMAIL to be set to your verified Resend account email.'
      );
      err.statusCode = 500;
      throw err;
    }

    if (requestedRecipient !== allowedTestEmail) {
      const err = new Error(
        `Testing mode active: Your logged-in account (${requestedRecipient}) does not match the verified test email (${allowedTestEmail}). Sign in with ${allowedTestEmail} for testing, or set RESEND_TEST_MODE=false with a verified domain.`
      );
      err.statusCode = 400;
      throw err;
    }
  } else {
    if (!from || /onboarding@resend\.dev/i.test(from)) {
      const err = new Error(
        'Production email sender requires a verified custom domain in RESEND_FROM_EMAIL (cannot use onboarding@resend.dev).'
      );
      err.statusCode = 502;
      throw err;
    }
  }

  try {
    const response = await axios.post(
      RESEND_API_URL,
      {
        from,
        to: [requestedRecipient],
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
      testMode: isTestMode,
      deliveredTo: requestedRecipient,
    };
  } catch (err) {
    if (err.statusCode) {
      throw err;
    }

    const apiMessage =
      err.response?.data?.message ||
      err.response?.data?.error ||
      err.message ||
      'Email provider request failed';

    if (/only send testing emails to your own email/i.test(apiMessage)) {
      const wrapped = new Error(
        'Resend sandbox limit: Enable RESEND_TEST_MODE=true with your verified RESEND_TEST_EMAIL for testing, or verify a custom domain at resend.com/domains for production.'
      );
      wrapped.statusCode = 502;
      throw wrapped;
    }

    const wrapped = new Error(`Email delivery failed: ${apiMessage}`);
    wrapped.statusCode = 502;
    throw wrapped;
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

module.exports = { sendOtp, sendEmail };
