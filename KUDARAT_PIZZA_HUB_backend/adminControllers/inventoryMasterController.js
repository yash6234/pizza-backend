const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const InventoryCategory = require("../models/InventoryCategory");
const InventoryItem = require("../models/InventoryItem");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

// ---------- Categories ----------

const AddCategory = async (req, res) => {
  try {
    logger.info("Add Inventory Category request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    if (!name) return res.status(400).json({ message: "name is required" });

    const category = new InventoryCategory({ name, description: toOptionalString(payload.description) });
    await category.save();

    logger.info(`AUDIT_EVENT: Master Updated - InventoryCategory Created - ${result.user.email} - ${category._id}`);
    return res.status(200).json({ message: "Inventory category created successfully", data: encryptData(category) });
  } catch (error) {
    logger.error(`AddCategory error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditCategory = async (req, res) => {
  try {
    logger.info("Edit Inventory Category request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const category = await InventoryCategory.findOne({ _id: payload.category_id, delete: false });
    if (!category) return res.status(404).json({ message: "Inventory category not found" });

    const name = toOptionalString(payload.name);
    const description = toOptionalString(payload.description);
    if (name !== undefined) category.name = name;
    if (description !== undefined) category.description = description;
    if (payload.active !== undefined) category.active = Boolean(payload.active);

    await category.save();
    logger.info(`AUDIT_EVENT: Master Updated - InventoryCategory Edited - ${result.user.email} - ${category._id}`);
    return res.status(200).json({ message: "Inventory category updated successfully", data: encryptData(category) });
  } catch (error) {
    logger.error(`EditCategory error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveCategory = async (req, res) => {
  try {
    logger.info("Remove Inventory Category request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const category = await InventoryCategory.findOne({ _id: payload.category_id, delete: false });
    if (!category) return res.status(404).json({ message: "Inventory category not found" });

    category.active = false;
    category.delete = true;
    await category.save();
    await InventoryItem.updateMany({ category_id: category._id }, { $set: { active: false } });

    logger.info(`AUDIT_EVENT: Master Updated - InventoryCategory Removed - ${result.user.email} - ${category._id}`);
    return res.status(200).json({ message: "Inventory category removed successfully" });
  } catch (error) {
    logger.error(`RemoveCategory error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListCategories = async (req, res) => {
  try {
    logger.info("List Inventory Categories request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const categories = await InventoryCategory.find({ delete: false }).sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Inventory categories fetched successfully", data: encryptData(categories) });
  } catch (error) {
    logger.error(`ListCategories error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

// ---------- Items ----------

const AddItem = async (req, res) => {
  try {
    logger.info("Add Inventory Item request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    const unit = toOptionalString(payload.unit);

    if (!name) return res.status(400).json({ message: "name is required" });
    if (!unit) return res.status(400).json({ message: "unit is required" });
    if (!payload.category_id) return res.status(400).json({ message: "category_id is required" });

    const category = await InventoryCategory.findOne({ _id: payload.category_id, delete: false });
    if (!category) return res.status(404).json({ message: "Inventory category not found" });

    const item = new InventoryItem({
      category_id: category._id,
      name,
      unit,
      current_stock: Number(payload.current_stock) || 0,
      low_stock_threshold: Number(payload.low_stock_threshold) || 0,
      purchase_price: Number(payload.purchase_price) || 0,
    });

    await item.save();
    logger.info(`AUDIT_EVENT: Master Updated - InventoryItem Created - ${result.user.email} - ${item._id}`);
    return res.status(200).json({ message: "Inventory item created successfully", data: encryptData(item) });
  } catch (error) {
    logger.error(`AddItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditItem = async (req, res) => {
  try {
    logger.info("Edit Inventory Item request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const item = await InventoryItem.findOne({ _id: payload.item_id, delete: false });
    if (!item) return res.status(404).json({ message: "Inventory item not found" });

    if (payload.category_id) {
      const category = await InventoryCategory.findOne({ _id: payload.category_id, delete: false });
      if (!category) return res.status(404).json({ message: "Inventory category not found" });
      item.category_id = category._id;
    }

    const name = toOptionalString(payload.name);
    const unit = toOptionalString(payload.unit);
    if (name !== undefined) item.name = name;
    if (unit !== undefined) item.unit = unit;
    if (payload.low_stock_threshold !== undefined) item.low_stock_threshold = Number(payload.low_stock_threshold) || 0;
    if (payload.purchase_price !== undefined) item.purchase_price = Number(payload.purchase_price) || 0;
    if (payload.active !== undefined) item.active = Boolean(payload.active);

    await item.save();
    logger.info(`AUDIT_EVENT: Master Updated - InventoryItem Edited - ${result.user.email} - ${item._id}`);
    return res.status(200).json({ message: "Inventory item updated successfully", data: encryptData(item) });
  } catch (error) {
    logger.error(`EditItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveItem = async (req, res) => {
  try {
    logger.info("Remove Inventory Item request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const item = await InventoryItem.findOne({ _id: payload.item_id, delete: false });
    if (!item) return res.status(404).json({ message: "Inventory item not found" });

    item.active = false;
    item.delete = true;
    await item.save();

    logger.info(`AUDIT_EVENT: Master Updated - InventoryItem Removed - ${result.user.email} - ${item._id}`);
    return res.status(200).json({ message: "Inventory item removed successfully" });
  } catch (error) {
    logger.error(`RemoveItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListItems = async (req, res) => {
  try {
    logger.info("List Inventory Items request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.category_id) filter.category_id = payload.category_id;
    if (payload.low_stock_only) filter.$expr = { $lte: ["$current_stock", "$low_stock_threshold"] };

    const items = await InventoryItem.find(filter).populate("category_id", "name").sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Inventory items fetched successfully", data: encryptData(items) });
  } catch (error) {
    logger.error(`ListItems error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  AddCategory, EditCategory, RemoveCategory, ListCategories,
  AddItem, EditItem, RemoveItem, ListItems,
};
