const mongoose = require("mongoose");

const incomeCategorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const IncomeCategory = mongoose.models.IncomeCategory || mongoose.model("IncomeCategory", incomeCategorySchema);

module.exports = IncomeCategory;
