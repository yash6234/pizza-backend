const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const Expense = require("../models/Expense");
const ExpenseCategory = require("../models/ExpenseCategory");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const CreateExpense = async (req, res) => {
  try {
    logger.info("Create Expense request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const amount = Number(payload.amount);
    if (Number.isNaN(amount) || amount <= 0) return res.status(400).json({ message: "Invalid amount" });

    const category = await ExpenseCategory.findOne({ _id: payload.category_id, delete: false, active: true });
    if (!category) return res.status(404).json({ message: "Expense category not found" });

    const expense = new Expense({
      category_id: category._id,
      amount,
      expense_date: payload.expense_date ? new Date(payload.expense_date) : new Date(),
      paid_to: toOptionalString(payload.paid_to),
      notes: toOptionalString(payload.notes),
      created_by: result.user._id,
    });
    await expense.save();

    logger.info(`AUDIT_EVENT: Expense Created - ${result.user.email} - ${expense._id}`);
    return res.status(200).json({ message: "Expense recorded successfully", data: encryptData(expense) });
  } catch (error) {
    logger.error(`CreateExpense error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListExpenses = async (req, res) => {
  try {
    logger.info("List Expenses request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.category_id) filter.category_id = payload.category_id;
    if (payload.from_date || payload.to_date) {
      filter.expense_date = {};
      if (payload.from_date) filter.expense_date.$gte = new Date(payload.from_date);
      if (payload.to_date) filter.expense_date.$lte = new Date(payload.to_date);
    }

    const expenses = await Expense.find(filter).populate("category_id", "name").sort({ expense_date: -1 }).lean();
    return res.status(200).json({ message: "Expenses fetched successfully", data: encryptData(expenses) });
  } catch (error) {
    logger.error(`ListExpenses error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const Summary = async (req, res) => {
  try {
    logger.info("Expense Summary request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const match = { delete: false };
    if (payload.from_date || payload.to_date) {
      match.expense_date = {};
      if (payload.from_date) match.expense_date.$gte = new Date(payload.from_date);
      if (payload.to_date) match.expense_date.$lte = new Date(payload.to_date);
    }

    const summary = await Expense.aggregate([
      { $match: match },
      { $group: { _id: "$category_id", total_amount: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $lookup: { from: "expensecategories", localField: "_id", foreignField: "_id", as: "category" } },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      { $project: { category_id: "$_id", _id: 0, total_amount: 1, count: 1, category_name: "$category.name" } },
    ]);

    return res.status(200).json({ message: "Expense summary fetched successfully", data: encryptData(summary) });
  } catch (error) {
    logger.error(`Summary error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListExpenseCategories = async (req, res) => {
  try {
    logger.info("List Expense Categories request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const categories = await ExpenseCategory.find({ delete: false, active: true }).sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Expense categories fetched successfully", data: encryptData(categories) });
  } catch (error) {
    logger.error(`ListExpenseCategories error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { CreateExpense, ListExpenses, Summary, ListExpenseCategories };
