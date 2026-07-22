const nodemailer = require("nodemailer");
const { logger } = require("../utils/logger");

const MAX_OTP_ATTEMPTS = 7;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getOtpValue() {
  if (process.env.STATIC_OTP) {
    return String(process.env.STATIC_OTP);
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getTodayISTKey() {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function getOtpExpiryMs() {
  return parseInt(process.env.OTP_EXPIRATION || "300000", 10);
}

function getOtpExpiryMinutes() {
  return Math.max(1, Math.ceil(getOtpExpiryMs() / 60000));
}

async function sendOtpEmail({ user, otp }) {
  if (!user.email) throw new Error("User email is missing");
  if (!process.env.EMAIL || !process.env.EMAIL_PASSWORD) {
    throw new Error("Email credentials are missing");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  return transporter.sendMail({
    from: process.env.EMAIL,
    to: user.email,
    subject: "Your Kudarat Unlimited Pizza Hub Login OTP",
    html: `
      <div style="font-family: Arial, sans-serif; color: #222; line-height: 1.5;">
        <h2>Login Verification</h2>
        <p>Hello ${user.name || "Admin"},</p>
        <p>Your one-time login code for Kudarat Unlimited Pizza Hub is:</p>
        <h1 style="letter-spacing: 4px;">${otp}</h1>
        <p>This code will expire in ${getOtpExpiryMinutes()} minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
      </div>
    `,
  });
}

function disableForOtpLimit(user) {
  user.active = false;
  user.isVerified = false;
  user.otp = null;
  user.otpExpires = null;
}

async function createAndSendLoginOtp({ user }) {
  const todayKey = getTodayISTKey();
  if (user.otpSendCountDate !== todayKey) {
    user.otpSendCountDate = todayKey;
    user.otpSendCount = 0;
  }

  if ((user.otpSendCount || 0) >= MAX_OTP_ATTEMPTS) {
    disableForOtpLimit(user);
    await user.save();
    return {
      error: true,
      status: 403,
      message: "OTP limit exceeded. Account disabled.",
    };
  }

  const otp = getOtpValue();
  user.otp = otp;
  user.otpExpires = Date.now() + getOtpExpiryMs();
  user.otpSendCount = (user.otpSendCount || 0) + 1;
  user.otpSendCountDate = todayKey;
  await user.save();

  try {
    await sendOtpEmail({ user, otp });
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      return {
        error: true,
        status: 500,
        message: "Failed to send OTP email",
      };
    }
    logger.warn(`OTP email delivery failed: ${error.message}. Dev OTP for ${user.email}: ${otp}`);
  }

  return { error: false, otp };
}

function isOtpExpired(otpExpires) {
  return Date.now() > otpExpires;
}

async function handleOtpVerificationFailure(user) {
  user.otpFailedAttempts = (user.otpFailedAttempts || 0) + 1;

  if (user.otpFailedAttempts >= MAX_OTP_ATTEMPTS) {
    disableForOtpLimit(user);
    await user.save();
    return {
      disabled: true,
      message: "OTP verification failed too many times. Account disabled.",
    };
  }

  await user.save();
  return {
    disabled: false,
    message: "Invalid or expired OTP",
  };
}

function clearOtpState(user) {
  user.otp = null;
  user.otpExpires = null;
  user.otpFailedAttempts = 0;
  user.otpSendCount = 0;
  user.otpSendCountDate = "";
}

module.exports = {
  MAX_OTP_ATTEMPTS,
  getOtpValue,
  createAndSendLoginOtp,
  isOtpExpired,
  handleOtpVerificationFailure,
  clearOtpState,
};
