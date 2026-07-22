const fs = require("fs");
const path = require("path");
const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest, validateManagerRequestPost } = require("../middlewares/managerValidation");
const MenuCategory = require("../models/MenuCategory");
const MenuItem = require("../models/MenuItem");

const CATEGORY_IMAGE_DIR = path.join(__dirname, "../uploads/menu_category");
const ITEM_IMAGE_DIR = path.join(__dirname, "../uploads/menu_item");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const renameImage = (dir, prefix, id, files = {}, fieldName = "image") => {
  const uploaded = files[fieldName]?.[0];
  if (!uploaded) return null;

  fs.mkdirSync(dir, { recursive: true });

  const ext = path.extname(uploaded.originalname || uploaded.filename || "").toLowerCase() || ".jpg";
  const newFileName = `${prefix}_${id.toString()}${ext}`;
  const newFilePath = path.join(dir, newFileName);

  if (fs.existsSync(newFilePath)) fs.unlinkSync(newFilePath);
  fs.renameSync(uploaded.path, newFilePath);
  return newFileName;
};

const deleteImageIfExists = (dir, fileName) => {
  if (!fileName) return;
  const filePath = path.join(dir, fileName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};

// ---------- Categories ----------

const AddCategory = async (req, res) => {
  try {
    logger.info("Add Menu Category request received from Manager");
    const result = await validateManagerRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.managerData || {};
    const name = toOptionalString(payload.name);
    if (!name) return res.status(400).json({ message: "name is required" });

    const category = new MenuCategory({
      name,
      description: toOptionalString(payload.description),
      display_order: Number(payload.display_order) || 0,
    });

    try {
      const image = renameImage(CATEGORY_IMAGE_DIR, "category", category._id, req.files || {});
      if (image) category.image = image;
    } catch (error) {
      logger.error(`AddCategory image handling failed: ${error.message}`);
      return res.status(500).json({ message: "Category image upload failed" });
    }

    await category.save();
    logger.info(`AUDIT_EVENT: Master Updated - MenuCategory Created - ${result.user.email} - ${category._id}`);

    return res.status(200).json({ message: "Menu category created successfully", data: encryptData(category) });
  } catch (error) {
    logger.error(`AddCategory error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditCategory = async (req, res) => {
  try {
    logger.info("Edit Menu Category request received from Manager");
    const result = await validateManagerRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.managerData || {};
    const category = await MenuCategory.findOne({ _id: payload.category_id, delete: false });
    if (!category) return res.status(404).json({ message: "Menu category not found" });

    const name = toOptionalString(payload.name);
    const description = toOptionalString(payload.description);
    if (name !== undefined) category.name = name;
    if (description !== undefined) category.description = description;
    if (payload.display_order !== undefined) category.display_order = Number(payload.display_order) || 0;
    if (payload.active !== undefined) category.active = Boolean(payload.active);

    try {
      const image = renameImage(CATEGORY_IMAGE_DIR, "category", category._id, req.files || {});
      if (image) {
        deleteImageIfExists(CATEGORY_IMAGE_DIR, category.image !== image ? category.image : null);
        category.image = image;
      }
    } catch (error) {
      logger.error(`EditCategory image handling failed: ${error.message}`);
      return res.status(500).json({ message: "Category image upload failed" });
    }

    await category.save();
    logger.info(`AUDIT_EVENT: Master Updated - MenuCategory Edited - ${result.user.email} - ${category._id}`);

    return res.status(200).json({ message: "Menu category updated successfully", data: encryptData(category) });
  } catch (error) {
    logger.error(`EditCategory error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveCategory = async (req, res) => {
  try {
    logger.info("Remove Menu Category request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const category = await MenuCategory.findOne({ _id: payload.category_id, delete: false });
    if (!category) return res.status(404).json({ message: "Menu category not found" });

    category.active = false;
    category.delete = true;
    await category.save();

    await MenuItem.updateMany({ category_id: category._id }, { $set: { active: false } });

    logger.info(`AUDIT_EVENT: Master Updated - MenuCategory Removed - ${result.user.email} - ${category._id}`);
    return res.status(200).json({ message: "Menu category removed successfully" });
  } catch (error) {
    logger.error(`RemoveCategory error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListCategories = async (req, res) => {
  try {
    logger.info("List Menu Categories request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const categories = await MenuCategory.find({ delete: false }).sort({ display_order: 1, name: 1 }).lean();
    return res.status(200).json({ message: "Menu categories fetched successfully", data: encryptData(categories) });
  } catch (error) {
    logger.error(`ListCategories error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

// ---------- Items ----------

const AddItem = async (req, res) => {
  try {
    logger.info("Add Menu Item request received from Manager");
    const result = await validateManagerRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.managerData || {};
    const name = toOptionalString(payload.name);
    const price = Number(payload.price);

    if (!name) return res.status(400).json({ message: "name is required" });
    if (!payload.category_id) return res.status(400).json({ message: "category_id is required" });
    if (Number.isNaN(price)) return res.status(400).json({ message: "Valid price is required" });

    const category = await MenuCategory.findOne({ _id: payload.category_id, delete: false });
    if (!category) return res.status(404).json({ message: "Menu category not found" });

    const item = new MenuItem({
      category_id: category._id,
      name,
      description: toOptionalString(payload.description),
      price,
      variants: Array.isArray(payload.variants) ? payload.variants : [],
      is_veg: payload.is_veg !== undefined ? Boolean(payload.is_veg) : true,
      is_available: payload.is_available !== undefined ? Boolean(payload.is_available) : true,
      tags: Array.isArray(payload.tags) ? payload.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      display_order: Number(payload.display_order) || 0,
    });

    try {
      const image = renameImage(ITEM_IMAGE_DIR, "item", item._id, req.files || {});
      if (image) item.image = image;
    } catch (error) {
      logger.error(`AddItem image handling failed: ${error.message}`);
      return res.status(500).json({ message: "Item image upload failed" });
    }

    await item.save();
    logger.info(`AUDIT_EVENT: Master Updated - MenuItem Created - ${result.user.email} - ${item._id}`);

    return res.status(200).json({ message: "Menu item created successfully", data: encryptData(item) });
  } catch (error) {
    logger.error(`AddItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditItem = async (req, res) => {
  try {
    logger.info("Edit Menu Item request received from Manager");
    const result = await validateManagerRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.managerData || {};
    const item = await MenuItem.findOne({ _id: payload.item_id, delete: false });
    if (!item) return res.status(404).json({ message: "Menu item not found" });

    if (payload.category_id) {
      const category = await MenuCategory.findOne({ _id: payload.category_id, delete: false });
      if (!category) return res.status(404).json({ message: "Menu category not found" });
      item.category_id = category._id;
    }

    const name = toOptionalString(payload.name);
    const description = toOptionalString(payload.description);
    if (name !== undefined) item.name = name;
    if (description !== undefined) item.description = description;
    if (payload.price !== undefined) {
      const price = Number(payload.price);
      if (Number.isNaN(price)) return res.status(400).json({ message: "Invalid price" });
      item.price = price;
    }
    if (Array.isArray(payload.variants)) item.variants = payload.variants;
    if (payload.is_veg !== undefined) item.is_veg = Boolean(payload.is_veg);
    if (payload.is_available !== undefined) item.is_available = Boolean(payload.is_available);
    if (Array.isArray(payload.tags)) item.tags = payload.tags.map((t) => String(t).trim()).filter(Boolean);
    if (payload.display_order !== undefined) item.display_order = Number(payload.display_order) || 0;
    if (payload.active !== undefined) item.active = Boolean(payload.active);

    try {
      const image = renameImage(ITEM_IMAGE_DIR, "item", item._id, req.files || {});
      if (image) {
        deleteImageIfExists(ITEM_IMAGE_DIR, item.image !== image ? item.image : null);
        item.image = image;
      }
    } catch (error) {
      logger.error(`EditItem image handling failed: ${error.message}`);
      return res.status(500).json({ message: "Item image upload failed" });
    }

    await item.save();
    logger.info(`AUDIT_EVENT: Master Updated - MenuItem Edited - ${result.user.email} - ${item._id}`);

    return res.status(200).json({ message: "Menu item updated successfully", data: encryptData(item) });
  } catch (error) {
    logger.error(`EditItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveItem = async (req, res) => {
  try {
    logger.info("Remove Menu Item request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const item = await MenuItem.findOne({ _id: payload.item_id, delete: false });
    if (!item) return res.status(404).json({ message: "Menu item not found" });

    item.active = false;
    item.delete = true;
    await item.save();

    logger.info(`AUDIT_EVENT: Master Updated - MenuItem Removed - ${result.user.email} - ${item._id}`);
    return res.status(200).json({ message: "Menu item removed successfully" });
  } catch (error) {
    logger.error(`RemoveItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListItems = async (req, res) => {
  try {
    logger.info("List Menu Items request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.category_id) filter.category_id = payload.category_id;

    const items = await MenuItem.find(filter).populate("category_id", "name").sort({ display_order: 1, name: 1 }).lean();
    return res.status(200).json({ message: "Menu items fetched successfully", data: encryptData(items) });
  } catch (error) {
    logger.error(`ListItems error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  AddCategory, EditCategory, RemoveCategory, ListCategories,
  AddItem, EditItem, RemoveItem, ListItems,
};
