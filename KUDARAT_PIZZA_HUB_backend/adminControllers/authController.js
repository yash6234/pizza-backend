const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Admin = require("../models/Admin");
const { encryptData, decryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const {
  createAndSendLoginOtp,
  handleOtpVerificationFailure,
  clearOtpState,
} = require("../services/otpDeliveryService");

const Login = async (req, res) => {
  try {
    logger.info("Admin Login request received");
    const decryptedData = decryptData(req.params.data);
    logger.info(`Decrypted login data - ${decryptedData.email} - ${decryptedData.password}`);
    const { email, password } = decryptedData;

    const user = await Admin.findOne({ email, delete: false });
    if (!user) {
      logger.warn("Admin not found");
      return res.status(404).json({ message: "Admin User not found" });
    }
    if (!user.isVerified) {
      logger.warn("Admin Account not verified");
      return res.status(400).json({ message: "Admin Account not verified" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      logger.warn("Invalid credentials");
      return res.status(400).json({ message: "Invalid credentials" });
    }

    logger.info(`Admin User authenticated successfully - ${user.email}`);

    logger.info("Generating New Token");
    const token = jwt.sign(
      { id: user._id, mobile_no: user.mobile_no, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );
    logger.info(`Token generated - ${token}`);
    const dt = {
      token,
      id: user._id,
      name: user.name,
      mobile_no: user.mobile_no,
      email: user.email,
      user: "Verified",
    };
    logger.info(`Data Created : ${dt.id} - ${dt.name} - ${dt.email} - ${dt.mobile_no} - ${dt.token}`);
    const encdata = encryptData(dt);
    res.status(200).json({
      data: encdata,
      message: encryptData({
        msg1: encryptData("OTP_Verified_Successfully_And_Response_Token_Sent"),
      }),
    });
    logger.info("Login Completed Successfully");
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    const status = /not configured|Decryption failed|Missing encrypted/i.test(error.message) ? 400 : 500;
    res.status(status).json({ message: "Error logging in", error: error.message });
  }
};

const LoginApp = async (req, res) => {
  try {
    logger.info("Admin Login request received (From Application)");
    const decryptedData = decryptData(req.params.data);
    logger.info(`Decrypted login data - ${decryptedData.mobile_no}`);
    const { mobile_no } = decryptedData;

    const user = await Admin.findOne({ mobile_no: String(mobile_no || "").trim(), delete: false });
    if (!user) {
      logger.warn("Admin not found");
      return res.status(404).json({ message: "Admin User not found" });
    }
    if (!user.isVerified) {
      logger.warn("Admin Account not verified");
      return res.status(400).json({ message: "Admin Account not verified" });
    }

    logger.info(`Admin User authenticated successfully - ${user.email}`);

    const otpResult = await createAndSendLoginOtp({ user });
    if (otpResult.error) {
      return res.status(otpResult.status).json({ message: otpResult.message });
    }

    logger.info(`User Verified and OTP Sent to Admin User on ${user.email} and OTP : ${user.otp}`);
    res.status(200).json({
      data: encryptData("User_Authenticated_And_OTP_Sent"),
      data1: encryptData(user.mobile_no),
      data2: encryptData(user._id),
    });
    logger.info("Login Completed Successfully");
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    const status = /not configured|Decryption failed|Missing encrypted/i.test(error.message) ? 400 : 500;
    res.status(status).json({ message: "Error logging in", error: error.message });
  }
};

isOtpExpired = (otpExpires) => {
  return Date.now() > otpExpires;
};

const VerifyOTP = async (req, res) => {
  try {
    logger.info("Admin OTP Verify request received");
    const decryptedData = decryptData(req.params.data);
    logger.info(`Decrypted login data - ${decryptedData.email} - ${decryptedData.otp} - ${decryptedData.id}`);
    let { email, otp, id } = decryptedData;
    logger.info(`Request From : ${email} ${otp} ${id}`);

    const user = await Admin.findOne({
      email,
      _id: new mongoose.Types.ObjectId(id),
      active: true,
      delete: false,
    });
    if (!user) {
      logger.error("User Not Found");
      return res.status(400).json({ message: "User not found" });
    }

    const staticOtp = process.env.STATIC_OTP ? String(process.env.STATIC_OTP) : null;
    const otpMatched = user.otp === String(otp) || (staticOtp && String(otp) === staticOtp);
    if (!otpMatched || isOtpExpired(user.otpExpires)) {
      logger.error("OTP Verification Failed or Expired");
      const failure = await handleOtpVerificationFailure(user);
      return res.status(failure.disabled ? 403 : 400).json({ message: failure.message });
    }

    logger.info("OTP Verified Successfully");
    clearOtpState(user);
    await user.save();

    logger.info("Generating New Token");
    const token = jwt.sign(
      { id: user._id, mobile_no: user.mobile_no, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );
    logger.info(`Token generated - ${token}`);
    const dt = {
      token,
      id: user._id,
      name: user.name,
      mobile_no: user.mobile_no,
      email: user.email,
      user: "Verified",
    };
    logger.info(`Data Created : ${dt.id} - ${dt.name} - ${dt.email} - ${dt.mobile_no} - ${dt.token}`);
    const encdata = encryptData(dt);
    res.status(200).json({
      data: encdata,
      message: encryptData({
        msg1: encryptData("OTP_Verified_Successfully_And_Response_Token_Sent"),
      }),
    });
    logger.info("Verification Response sent");
  } catch (err) {
    logger.error(`Verification error: ${err.message}`);
    res.status(500).json({ message: "Server Error" });
  }
};

const VerifyOTPApp = async (req, res) => {
  try {
    logger.info("Admin OTP Verify request received (From Application)");
    const decryptedData = decryptData(req.params.data);
    logger.info(`Decrypted login data - ${decryptedData.mobile_no} - ${decryptedData.otp} - ${decryptedData.id}`);
    let { mobile_no, otp, id } = decryptedData;
    logger.info(`Request From : ${mobile_no} ${otp} ${id}`);

    const user = await Admin.findOne({
      mobile_no: String(mobile_no || "").trim(),
      _id: new mongoose.Types.ObjectId(id),
      active: true,
      delete: false,
    });
    if (!user) {
      logger.error("User Not Found");
      return res.status(400).json({ message: "User not found" });
    }

    const staticOtp = process.env.STATIC_OTP ? String(process.env.STATIC_OTP) : null;
    const otpMatched = user.otp === String(otp) || (staticOtp && String(otp) === staticOtp);
    if (!otpMatched || isOtpExpired(user.otpExpires)) {
      logger.error("OTP Verification Failed or Expired");
      const failure = await handleOtpVerificationFailure(user);
      return res.status(failure.disabled ? 403 : 400).json({ message: failure.message });
    }

    logger.info("OTP Verified Successfully");
    clearOtpState(user);
    await user.save();

    logger.info("Generating New Token");
    const token = jwt.sign(
      { id: user._id, mobile_no: user.mobile_no, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );
    logger.info(`Token generated - ${token}`);
    const dt = {
      token,
      id: user._id,
      name: user.name,
      mobile_no: user.mobile_no,
      email: user.email,
      user: "Verified",
    };
    logger.info(`Data Created : ${dt.id} - ${dt.name} - ${dt.email} - ${dt.mobile_no} - ${dt.token}`);
    const encdata = encryptData(dt);
    res.status(200).json({
      data: encdata,
      message: encryptData({
        msg1: encryptData("OTP_Verified_Successfully_And_Response_Token_Sent"),
      }),
    });
    logger.info("Verification Response sent");
  } catch (err) {
    logger.error(`Verification error: ${err.message}`);
    res.status(500).json({ message: "Server Error" });
  }
};

module.exports = { Login, VerifyOTP, LoginApp, VerifyOTPApp };
