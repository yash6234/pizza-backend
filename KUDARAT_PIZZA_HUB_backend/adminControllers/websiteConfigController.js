const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const Website = require("../models/Website");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const ViewWebsiteConfig = async (req, res) => {
  try {
    logger.info("View Website Config request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const website = await Website.findOne({ delete: false }).lean();
    return res.status(200).json({ message: "Website configuration fetched successfully", data: encryptData(website || {}) });
  } catch (error) {
    logger.error(`ViewWebsiteConfig error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditWebsiteConfig = async (req, res) => {
  try {
    logger.info("Edit Website Config request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};

    let website = await Website.findOne({ delete: false });
    if (!website) website = new Website({});

    const stringFields = ["meta_title", "meta_description", "theme_color", "hero_heading", "hero_subheading", "about_us_title", "about_us_content"];
    for (const field of stringFields) {
      const value = toOptionalString(payload[field]);
      if (value !== undefined) website[field] = value;
    }

    if (Array.isArray(payload.meta_keywords)) {
      website.meta_keywords = payload.meta_keywords.map((k) => String(k).trim()).filter(Boolean);
    }

    if (payload.social_links && typeof payload.social_links === "object") {
      website.social_links = {
        facebook: toOptionalString(payload.social_links.facebook) || website.social_links?.facebook,
        instagram: toOptionalString(payload.social_links.instagram) || website.social_links?.instagram,
        twitter: toOptionalString(payload.social_links.twitter) || website.social_links?.twitter,
        youtube: toOptionalString(payload.social_links.youtube) || website.social_links?.youtube,
        whatsapp: toOptionalString(payload.social_links.whatsapp) || website.social_links?.whatsapp,
      };
    }

    if (payload.active !== undefined) website.active = Boolean(payload.active);

    await website.save();

    logger.info(`AUDIT_EVENT: Website Updated - ${result.user.email}`);
    return res.status(200).json({ message: "Website configuration updated successfully", data: encryptData(website) });
  } catch (error) {
    logger.error(`EditWebsiteConfig error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { ViewWebsiteConfig, EditWebsiteConfig };
