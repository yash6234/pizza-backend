const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const PaymentMethod = require("../models/PaymentMethod");
const TaxConfig = require("../models/TaxConfig");
const ExpenseCategory = require("../models/ExpenseCategory");
const IncomeCategory = require("../models/IncomeCategory");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

// Builds { Add, Edit, Remove, List } handlers for a simple lookup collection.
// buildFields(payload, existingDoc) returns { error } or { value } to apply to the doc.
const buildCrud = (Model, label, idField, buildFields) => {
  const Add = async (req, res) => {
    try {
      logger.info(`Add ${label} request received from Admin`);
      const result = await validateAdminRequest(req, res);
      if (result.error) return res.status(result.status).json({ message: result.message });

      const payload = result.data || {};
      const fields = buildFields(payload);
      if (fields.error) return res.status(400).json({ message: fields.error });

      const doc = new Model(fields.value);
      await doc.save();

      logger.info(`AUDIT_EVENT: Master Updated - ${label} Created - ${result.user.email} - ${doc._id}`);
      return res.status(200).json({ message: `${label} created successfully`, data: encryptData(doc) });
    } catch (error) {
      logger.error(`Add${label} error: ${error.message}`);
      return res.status(500).json({ message: "Server error" });
    }
  };

  const Edit = async (req, res) => {
    try {
      logger.info(`Edit ${label} request received from Admin`);
      const result = await validateAdminRequest(req, res);
      if (result.error) return res.status(result.status).json({ message: result.message });

      const payload = result.data || {};
      const doc = await Model.findOne({ _id: payload[idField], delete: false });
      if (!doc) return res.status(404).json({ message: `${label} not found` });

      const fields = buildFields(payload, doc);
      if (fields.error) return res.status(400).json({ message: fields.error });
      Object.assign(doc, fields.value);
      if (payload.active !== undefined) doc.active = Boolean(payload.active);

      await doc.save();
      logger.info(`AUDIT_EVENT: Master Updated - ${label} Edited - ${result.user.email} - ${doc._id}`);
      return res.status(200).json({ message: `${label} updated successfully`, data: encryptData(doc) });
    } catch (error) {
      logger.error(`Edit${label} error: ${error.message}`);
      return res.status(500).json({ message: "Server error" });
    }
  };

  const Remove = async (req, res) => {
    try {
      logger.info(`Remove ${label} request received from Admin`);
      const result = await validateAdminRequest(req, res);
      if (result.error) return res.status(result.status).json({ message: result.message });

      const payload = result.data || {};
      const doc = await Model.findOne({ _id: payload[idField], delete: false });
      if (!doc) return res.status(404).json({ message: `${label} not found` });

      doc.active = false;
      doc.delete = true;
      await doc.save();

      logger.info(`AUDIT_EVENT: Master Updated - ${label} Removed - ${result.user.email} - ${doc._id}`);
      return res.status(200).json({ message: `${label} removed successfully` });
    } catch (error) {
      logger.error(`Remove${label} error: ${error.message}`);
      return res.status(500).json({ message: "Server error" });
    }
  };

  const List = async (req, res) => {
    try {
      logger.info(`List ${label} request received from Admin`);
      const result = await validateAdminRequest(req, res);
      if (result.error) return res.status(result.status).json({ message: result.message });

      const docs = await Model.find({ delete: false }).sort({ name: 1 }).lean();
      return res.status(200).json({ message: `${label} fetched successfully`, data: encryptData(docs) });
    } catch (error) {
      logger.error(`List${label} error: ${error.message}`);
      return res.status(500).json({ message: "Server error" });
    }
  };

  return { Add, Edit, Remove, List };
};

const paymentMethodHandlers = buildCrud(PaymentMethod, "PaymentMethod", "payment_method_id", (payload) => {
  const name = toOptionalString(payload.name);
  const code = toOptionalString(payload.code);
  if (payload.name !== undefined && !name) return { error: "name is required" };
  const value = {};
  if (name !== undefined) value.name = name;
  if (code !== undefined) value.code = code;
  return { value };
});

const taxConfigHandlers = buildCrud(TaxConfig, "TaxConfig", "tax_config_id", (payload) => {
  const name = toOptionalString(payload.name);
  if (payload.name !== undefined && !name) return { error: "name is required" };
  const value = {};
  if (name !== undefined) value.name = name;
  if (payload.percentage !== undefined) {
    const percentage = Number(payload.percentage);
    if (Number.isNaN(percentage)) return { error: "Invalid percentage" };
    value.percentage = percentage;
  }
  if (payload.is_default !== undefined) value.is_default = Boolean(payload.is_default);
  return { value };
});

const expenseCategoryHandlers = buildCrud(ExpenseCategory, "ExpenseCategory", "expense_category_id", (payload) => {
  const name = toOptionalString(payload.name);
  const description = toOptionalString(payload.description);
  if (payload.name !== undefined && !name) return { error: "name is required" };
  const value = {};
  if (name !== undefined) value.name = name;
  if (description !== undefined) value.description = description;
  return { value };
});

const incomeCategoryHandlers = buildCrud(IncomeCategory, "IncomeCategory", "income_category_id", (payload) => {
  const name = toOptionalString(payload.name);
  const description = toOptionalString(payload.description);
  if (payload.name !== undefined && !name) return { error: "name is required" };
  const value = {};
  if (name !== undefined) value.name = name;
  if (description !== undefined) value.description = description;
  return { value };
});

module.exports = {
  AddPaymentMethod: paymentMethodHandlers.Add,
  EditPaymentMethod: paymentMethodHandlers.Edit,
  RemovePaymentMethod: paymentMethodHandlers.Remove,
  ListPaymentMethods: paymentMethodHandlers.List,

  AddTaxConfig: taxConfigHandlers.Add,
  EditTaxConfig: taxConfigHandlers.Edit,
  RemoveTaxConfig: taxConfigHandlers.Remove,
  ListTaxConfigs: taxConfigHandlers.List,

  AddExpenseCategory: expenseCategoryHandlers.Add,
  EditExpenseCategory: expenseCategoryHandlers.Edit,
  RemoveExpenseCategory: expenseCategoryHandlers.Remove,
  ListExpenseCategories: expenseCategoryHandlers.List,

  AddIncomeCategory: incomeCategoryHandlers.Add,
  EditIncomeCategory: incomeCategoryHandlers.Edit,
  RemoveIncomeCategory: incomeCategoryHandlers.Remove,
  ListIncomeCategories: incomeCategoryHandlers.List,
};
