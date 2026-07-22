const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Manager = require("../models/Manager");
const { encryptData, decryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const {
  createAndSendLoginOtp,
  handleOtpVerificationFailure,
  clearOtpState,
} = require("../services/otpDeliveryService");

const Login = async (req, res) => {
  try {
    logger.info("Manager Login request received");
    const decryptedData = decryptData(req.params.data);
    logger.info(`Decrypted login data - ${decryptedData.email} - ${decryptedData.password}`);
    const { email, password } = decryptedData;

    const user = await Manager.findOne({ email, delete: false });
    if (!user) {
      logger.warn("Manager not found");
      return res.status(404).json({ message: "Manager User not found" });
    }
    if (!user.isVerified) {
      logger.warn("Manager Account not verified");
      return res.status(400).json({ message: "Manager Account not verified" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      logger.warn("Invalid credentials");
      return res.status(400).json({ message: "Invalid credentials" });
    }

    logger.info(`Manager User authenticated successfully - ${user.email}`);

    const otpResult = await createAndSendLoginOtp({ user });
    if (otpResult.error) {
      return res.status(otpResult.status).json({ message: otpResult.message });
    }

    logger.info(`User Verified and OTP Sent to Manager User on ${user.email} and OTP : ${user.otp}`);
    res.status(200).json({
      data: encryptData("User_Authenticated_And_OTP_Sent"),
      data1: encryptData(user.email),
      data2: encryptData(user._id),
    });
    logger.info("Login Completed Successfully");
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(500).json({ message: "Error logging in", error: error.message });
  }
};

isOtpExpired = (otpExpires) => {
  return Date.now() > otpExpires;
};

const VerifyOTP = async (req, res) => {
  try {
    logger.info("Manager OTP Verify request received");
    const decryptedData = decryptData(req.params.data);
    logger.info(`Decrypted login data - ${decryptedData.email} - ${decryptedData.otp} - ${decryptedData.id}`);
    let { email, otp, id } = decryptedData;
    logger.info(`Request From : ${email} ${otp} ${id}`);

    const user = await Manager.findOne({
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

const Logout = async (req, res) => {
  try {
    logger.info("Manager Logout request received");
    const result = await validateManagerRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ message: result.message });
    }

    logger.info(`AUDIT_EVENT: Manager Logout - ${result.user.email}`);
    res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    logger.error(`Logout error: ${error.message}`);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { Login, VerifyOTP, Logout };
