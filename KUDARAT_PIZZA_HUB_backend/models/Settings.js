const mongoose = require("mongoose");

const settingsSchema = new mongoose.Schema({
  currency: { type: String, default: "INR" },
  currency_symbol: { type: String, default: "₹" },
  timezone: { type: String, default: "Asia/Kolkata" },
  date_format: { type: String, default: "DD-MM-YYYY" },
  default_tax_config_id: { type: mongoose.Schema.Types.ObjectId, ref: "TaxConfig" },
  invoice_footer_note: { type: String },
  low_stock_alerts_enabled: { type: Boolean, default: true },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Settings = mongoose.models.Settings || mongoose.model("Settings", settingsSchema);

module.exports = Settings;
