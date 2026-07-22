const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema({
  category_id: { type: mongoose.Schema.Types.ObjectId, ref: "ExpenseCategory", required: true },
  amount: { type: Number, required: true },
  expense_date: { type: Date, required: true, default: Date.now },
  paid_to: { type: String },
  notes: { type: String },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: "Manager" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

expenseSchema.index({ delete: 1, expense_date: -1 });
expenseSchema.index({ category_id: 1, expense_date: -1 });

const Expense = mongoose.models.Expense || mongoose.model("Expense", expenseSchema);

module.exports = Expense;
