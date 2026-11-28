const axios = require('axios');

const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Send a transactional email via the Resend HTTPS API.
 * Throws a sanitized Error on configuration or delivery failures.
 */
const sendEmail = async ({ to, subject, text, html }) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('Email service is not configured (missing RESEND_API_KEY).');
  }

  const recipient = (to || '').trim();
  if (!recipient) {
    throw new Error('Recipient email address is required.');
  }

  const from = process.env.RESEND_FROM_EMAIL || 'InternArea <onboarding@resend.dev>';

  try {
    const response = await axios.post(
      RESEND_API_URL,
      {
        from,
        to: [recipient],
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

    return response.data;
  } catch (err) {
    const apiMessage =
      err.response?.data?.message ||
      err.response?.data?.error ||
      err.message ||
      'Email provider request failed';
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

module.exports = { sendOtp, sendEmail };
