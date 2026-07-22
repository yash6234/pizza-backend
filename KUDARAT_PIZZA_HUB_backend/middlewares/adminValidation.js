const jwt = require("jsonwebtoken");
const { decryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const Admin = require("../models/Admin");

const validateAdminRequest = async (req, res) => {
  try {
    logger.info("Admin request validation started");

    let newData;
    let decryptedData;
    try {
      decryptedData = decryptData(req.params.data);
      newData = decryptData(decryptedData.data);
    } catch (error) {
      logger.error(`Decryption failed: ${error.message}`);
      return { error: true, status: 400, message: "Invalid data" };
    }

    const { token, id, mobile_no: mobNo, email } = newData;

    let dt;
    try {
      dt = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      logger.warn("Invalid or expired token");
      return { error: true, status: 401, message: "Unauthorized" };
    }

    const user = await Admin.findById(id);
    if (!user || !user.isVerified || user.delete === true || user.active === false) {
      logger.warn("Unauthorized user");
      return { error: true, status: 403, message: "Unauthorized" };
    }

    const isIdValid = dt.id.toString() === user._id.toString() && user._id.toString() === id.toString();
    const isMobileValid = dt.mobile_no === user.mobile_no && user.mobile_no === mobNo;
    const isEmailValid = dt.email === user.email && user.email === email;

    if (!isIdValid || !isMobileValid || !isEmailValid) {
      logger.warn("Unauthorized user");
      return { error: true, status: 403, message: "Unauthorized" };
    }

    logger.info("Admin request validated successfully");

    return {
      error: false,
      user,
      adminData: newData,
      data: decryptedData,
    };
  } catch (err) {
    logger.error(`Validation error: ${err.message}`);
    return { error: true, status: 500, message: "Server Error" };
  }
};

const validateAdminRequestPost = async (req, res) => {
  try {
    logger.info("Admin request validation started");

    let newData;
    let newData1;
    let decryptedData;

    try {
      decryptedData = req.body;
    } catch (error) {
      logger.error(`Decryption failed1: ${error.message}`);
      return { error: true, status: 400, message: "Invalid data" };
    }

    try {
      const fixedCipher = decodeURIComponent(decryptedData.data);
      newData = decryptData(fixedCipher);
    } catch (error) {
      logger.error(`Decryption failed2: ${error.message}`);
      return { error: true, status: 400, message: "Invalid data" };
    }

    try {
      const fixedCipher = decodeURIComponent(newData.data);
      newData1 = decryptData(fixedCipher);
    } catch (error) {
      logger.error(`Decryption failed3: ${error.message}`);
      return { error: true, status: 400, message: "Invalid data" };
    }

    const { token, id, mobile_no: mobNo, email } = newData1;

    let dt;
    try {
      dt = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      logger.warn("Invalid or expired token");
      return { error: true, status: 401, message: "Unauthorized" };
    }

    const user = await Admin.findById(id);
    if (!user || !user.isVerified || user.delete === true || user.active === false) {
      logger.warn("Unauthorized user");
      return { error: true, status: 403, message: "Unauthorized" };
    }

    const isIdValid = dt.id.toString() === user._id.toString() && user._id.toString() === id.toString();
    const isMobileValid = dt.mobile_no === user.mobile_no && user.mobile_no === mobNo;
    const isEmailValid = dt.email === user.email && user.email === email;

    if (!isIdValid || !isMobileValid || !isEmailValid) {
      logger.warn("Unauthorized user");
      return { error: true, status: 403, message: "Unauthorized" };
    }

    logger.info("Admin request validated successfully");

    return {
      error: false,
      user,
      adminData: newData,
    };
  } catch (err) {
    logger.error(`Validation error: ${err.message}`);
    return { error: true, status: 500, message: "Server Error" };
  }
};

module.exports = { validateAdminRequest, validateAdminRequestPost };
