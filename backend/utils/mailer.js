const nodemailer = require('nodemailer');

// Configure transporter using environment variables (SMTP must be set in .env)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT, 10),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendOtp = async (to, otp) => {
  const mailOptions = {
    from: `"InternArea" <${process.env.SMTP_USER || 'student@internarea.com'}>`,
    to,
    subject: 'Your InternArea Verification Code',
    text: `Your OTP is ${otp}. It expires in 5 minutes.`,
  };
  await transporter.sendMail(mailOptions);
};

module.exports = { sendOtp };
