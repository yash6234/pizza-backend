const mongoose = require("mongoose");

const expenseCategorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const ExpenseCategory = mongoose.models.ExpenseCategory || mongoose.model("ExpenseCategory", expenseCategorySchema);

module.exports = ExpenseCategory;
