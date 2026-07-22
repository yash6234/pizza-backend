const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");
const { encryptData, decryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest, validateAdminRequestPost } = require("../middlewares/adminValidation");
const Admin = require("../models/Admin");

const PROFILE_SELECT = "name email mobile_no date_of_birth gender photo active isVerified createdAt updatedAt";
const PROFILE_UPLOAD_DIR = path.join(__dirname, "../uploads/profile_photos");
const ALLOWED_GENDERS = new Set(["male", "female", "other"]);

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const parseProfileDate = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const renameProfilePhoto = (user, files = {}) => {
  const uploadedPhoto = files.photo?.[0];
  if (!uploadedPhoto) return null;

  fs.mkdirSync(PROFILE_UPLOAD_DIR, { recursive: true });

  const ext = path.extname(uploadedPhoto.originalname || uploadedPhoto.filename || "").toLowerCase() || ".jpg";
  const newFileName = `${user._id.toString()}_photo${ext}`;
  const newFilePath = path.join(PROFILE_UPLOAD_DIR, newFileName);

  if (fs.existsSync(newFilePath)) {
    fs.unlinkSync(newFilePath);
  }

  fs.renameSync(uploadedPhoto.path, newFilePath);

  if (user.photo && user.photo !== newFileName) {
    const oldFilePath = path.join(PROFILE_UPLOAD_DIR, user.photo);
    if (fs.existsSync(oldFilePath)) {
      fs.unlinkSync(oldFilePath);
    }
  }

  return newFileName;
};

const ViewProfile = async (req, res) => {
  try {
    logger.info("View Profile request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ message: result.message });
    }

    const profile = await Admin.findById(result.user._id).select(PROFILE_SELECT).lean();
    if (!profile) {
      return res.status(404).json({ message: "Admin not found" });
    }

    return res.status(200).json({
      message: "Profile fetched successfully",
      data: encryptData(profile),
    });
  } catch (error) {
    logger.error(`ViewProfile error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditProfile = async (req, res) => {
  try {
    logger.info("Edit Profile request received from Admin");
    const result = await validateAdminRequestPost(req, res);
    if (result.error) {
      return res.status(result.status).json({ message: result.message });
    }

    const payload = result.adminData || {};

    const user = await Admin.findById(result.user._id);
    if (!user) {
      return res.status(404).json({ message: "Admin not found" });
    }

    const name = toOptionalString(payload.name);
    const email = toOptionalString(payload.email)?.toLowerCase();
    const mobileNo = toOptionalString(payload.mobile_no);
    const gender = toOptionalString(payload.gender)?.toLowerCase();
    const dateOfBirth = parseProfileDate(payload.date_of_birth);

    if (payload.date_of_birth !== undefined && dateOfBirth === null) {
      return res.status(400).json({ message: "Invalid date_of_birth" });
    }

    if (gender !== undefined && !ALLOWED_GENDERS.has(gender)) {
      return res.status(400).json({ message: "Invalid gender" });
    }

    if (name !== undefined) user.name = name;

    if (email !== undefined && email !== user.email) {
      const existingEmail = await Admin.findOne({ email, _id: { $ne: user._id } }).lean();
      if (existingEmail) {
        return res.status(409).json({ message: "Email already exists" });
      }
      user.email = email;
    }

    if (mobileNo !== undefined && mobileNo !== user.mobile_no) {
      const existingMobile = await Admin.findOne({ mobile_no: mobileNo, _id: { $ne: user._id } }).lean();
      if (existingMobile) {
        return res.status(409).json({ message: "Mobile number already exists" });
      }
      user.mobile_no = mobileNo;
    }

    if (gender !== undefined) user.gender = gender;
    if (dateOfBirth !== undefined) user.date_of_birth = dateOfBirth;

    try {
      const photo = renameProfilePhoto(user, req.files || {});
      if (photo) user.photo = photo;
    } catch (error) {
      logger.error(`EditProfile photo handling failed: ${error.message}`);
      return res.status(500).json({ message: "Profile photo update failed" });
    }

    await user.save();

    const updatedProfile = await Admin.findById(user._id).select(PROFILE_SELECT).lean();

    return res.status(200).json({
      message: "Profile updated successfully",
      data: encryptData(updatedProfile),
    });
  } catch (error) {
    logger.error(`EditProfile error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ChangePassword = async (req, res) => {
  try {
    logger.info("Change Password request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ message: result.message });
    }

    const payload = result.data || {};
    const currentPassword = toOptionalString(payload.current_password);
    const newPassword = toOptionalString(payload.new_password);
    const confirmPassword = toOptionalString(payload.confirm_password);

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "current_password and new_password are required" });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ message: "New password and confirm password do not match" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters" });
    }

    const user = await Admin.findById(result.user._id);
    if (!user) {
      return res.status(404).json({ message: "Admin not found" });
    }

    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    user.password = newPassword;
    await user.save();

    logger.info(`AUDIT_EVENT: Admin Password Changed - ${user.email}`);

    return res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    logger.error(`ChangePassword error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { ViewProfile, EditProfile, ChangePassword };
