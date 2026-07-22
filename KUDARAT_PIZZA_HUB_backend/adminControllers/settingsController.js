const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const Settings = require("../models/Settings");
const TaxConfig = require("../models/TaxConfig");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const ViewSettings = async (req, res) => {
  try {
    logger.info("View Settings request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    let settings = await Settings.findOne({ delete: false }).lean();
    if (!settings) settings = await new Settings({}).save();

    return res.status(200).json({ message: "Settings fetched successfully", data: encryptData(settings) });
  } catch (error) {
    logger.error(`ViewSettings error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditSettings = async (req, res) => {
  try {
    logger.info("Edit Settings request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    let settings = await Settings.findOne({ delete: false });
    if (!settings) settings = new Settings({});

    const stringFields = ["currency", "currency_symbol", "timezone", "date_format", "invoice_footer_note"];
    for (const field of stringFields) {
      const value = toOptionalString(payload[field]);
      if (value !== undefined) settings[field] = value;
    }

    if (payload.default_tax_config_id) {
      const taxConfig = await TaxConfig.findOne({ _id: payload.default_tax_config_id, delete: false });
      if (!taxConfig) return res.status(404).json({ message: "Tax config not found" });
      settings.default_tax_config_id = taxConfig._id;
    }

    if (payload.low_stock_alerts_enabled !== undefined) {
      settings.low_stock_alerts_enabled = Boolean(payload.low_stock_alerts_enabled);
    }

    await settings.save();

    logger.info(`AUDIT_EVENT: Master Updated - Settings Edited - ${result.user.email}`);
    return res.status(200).json({ message: "Settings updated successfully", data: encryptData(settings) });
  } catch (error) {
    logger.error(`EditSettings error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { ViewSettings, EditSettings };
