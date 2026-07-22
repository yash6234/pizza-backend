const fs = require("fs");
const path = require("path");
const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest, validateAdminRequestPost } = require("../middlewares/adminValidation");
const Restaurant = require("../models/Restaurant");

const LOGO_UPLOAD_DIR = path.join(__dirname, "../uploads/restaurant_logo");
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const renameLogo = (restaurantId, files = {}) => {
  const uploadedLogo = files.logo?.[0];
  if (!uploadedLogo) return null;

  fs.mkdirSync(LOGO_UPLOAD_DIR, { recursive: true });

  const ext = path.extname(uploadedLogo.originalname || uploadedLogo.filename || "").toLowerCase() || ".jpg";
  const newFileName = `${restaurantId.toString()}_logo${ext}`;
  const newFilePath = path.join(LOGO_UPLOAD_DIR, newFileName);

  if (fs.existsSync(newFilePath)) {
    fs.unlinkSync(newFilePath);
  }

  fs.renameSync(uploadedLogo.path, newFilePath);
  return newFileName;
};

const normalizeBusinessHours = (hours) => {
  if (!Array.isArray(hours)) return undefined;
  const byDay = new Map();
  for (const entry of hours) {
    if (!entry || !DAYS.includes(entry.day)) continue;
    byDay.set(entry.day, {
      day: entry.day,
      open_time: toOptionalString(entry.open_time) || "",
      close_time: toOptionalString(entry.close_time) || "",
      is_closed: Boolean(entry.is_closed),
    });
  }
  return DAYS.map((day) => byDay.get(day) || { day, open_time: "", close_time: "", is_closed: false });
};

const ViewRestaurant = async (req, res) => {
  try {
    logger.info("View Restaurant request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ message: result.message });
    }

    const restaurant = await Restaurant.findOne({ delete: false }).lean();

    return res.status(200).json({
      message: "Restaurant fetched successfully",
      data: encryptData(restaurant || {}),
    });
  } catch (error) {
    logger.error(`ViewRestaurant error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditRestaurant = async (req, res) => {
  try {
    logger.info("Edit Restaurant request received from Admin");
    const result = await validateAdminRequestPost(req, res);
    if (result.error) {
      return res.status(result.status).json({ message: result.message });
    }

    const payload = result.adminData || {};

    let restaurant = await Restaurant.findOne({ delete: false });
    if (!restaurant) {
      if (!toOptionalString(payload.name)) {
        return res.status(400).json({ message: "name is required to create the Restaurant profile" });
      }
      restaurant = new Restaurant({ name: payload.name });
    }

    const stringFields = [
      "name", "tagline", "description", "gstin", "registration_number",
      "phone", "email", "address_line1", "address_line2", "city", "state",
      "pincode", "country", "google_maps_link",
    ];
    for (const field of stringFields) {
      const value = toOptionalString(payload[field]);
      if (value !== undefined) restaurant[field] = value;
    }

    if (Array.isArray(payload.cuisine_type)) {
      restaurant.cuisine_type = payload.cuisine_type.map((c) => String(c).trim()).filter(Boolean);
    }

    const businessHours = normalizeBusinessHours(payload.business_hours);
    if (businessHours) restaurant.business_hours = businessHours;

    if (payload.active !== undefined) restaurant.active = Boolean(payload.active);

    try {
      const logo = renameLogo(restaurant._id, req.files || {});
      if (logo) {
        if (restaurant.logo && restaurant.logo !== logo) {
          const oldPath = path.join(LOGO_UPLOAD_DIR, restaurant.logo);
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }
        restaurant.logo = logo;
      }
    } catch (error) {
      logger.error(`EditRestaurant logo handling failed: ${error.message}`);
      return res.status(500).json({ message: "Restaurant logo update failed" });
    }

    await restaurant.save();

    logger.info(`AUDIT_EVENT: Master Updated - Restaurant - ${result.user.email}`);

    return res.status(200).json({
      message: "Restaurant updated successfully",
      data: encryptData(restaurant),
    });
  } catch (error) {
    logger.error(`EditRestaurant error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { ViewRestaurant, EditRestaurant };
