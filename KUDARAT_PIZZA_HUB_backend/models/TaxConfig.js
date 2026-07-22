const mongoose = require("mongoose");

const taxConfigSchema = new mongoose.Schema({
  name: { type: String, required: true },
  percentage: { type: Number, required: true },
  is_default: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const TaxConfig = mongoose.models.TaxConfig || mongoose.model("TaxConfig", taxConfigSchema);

module.exports = TaxConfig;
