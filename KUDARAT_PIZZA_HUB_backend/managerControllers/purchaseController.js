const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const PurchaseEntry = require("../models/PurchaseEntry");
const InventoryItem = require("../models/InventoryItem");
const InventoryLog = require("../models/InventoryLog");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const CreateEntry = async (req, res) => {
  try {
    logger.info("Create Purchase Entry request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const supplierName = toOptionalString(payload.supplier_name);
    const quantity = Number(payload.quantity);
    const unitPrice = Number(payload.unit_price);

    if (!supplierName) return res.status(400).json({ message: "supplier_name is required" });
    if (Number.isNaN(quantity) || quantity <= 0) return res.status(400).json({ message: "Invalid quantity" });
    if (Number.isNaN(unitPrice) || unitPrice < 0) return res.status(400).json({ message: "Invalid unit_price" });

    const item = await InventoryItem.findOne({ _id: payload.item_id, delete: false, active: true });
    if (!item) return res.status(404).json({ message: "Inventory item not found" });

    const entry = new PurchaseEntry({
      supplier_name: supplierName,
      item_id: item._id,
      quantity,
      unit_price: unitPrice,
      total_amount: Math.round((quantity * unitPrice + Number.EPSILON) * 100) / 100,
      invoice_number: toOptionalString(payload.invoice_number),
      purchase_date: payload.purchase_date ? new Date(payload.purchase_date) : new Date(),
      notes: toOptionalString(payload.notes),
      created_by: result.user._id,
    });
    await entry.save();

    item.current_stock += quantity;
    item.purchase_price = unitPrice;
    await item.save();

    await new InventoryLog({
      item_id: item._id,
      type: "in",
      quantity,
      resulting_stock: item.current_stock,
      notes: `Purchase entry ${entry._id} - ${supplierName}`,
      performed_by: result.user._id,
    }).save();

    logger.info(`AUDIT_EVENT: Inventory Updated - purchase - ${result.user.email} - ${item._id} - stock=${item.current_stock}`);
    return res.status(200).json({ message: "Purchase entry recorded successfully", data: encryptData(entry) });
  } catch (error) {
    logger.error(`CreateEntry error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListEntries = async (req, res) => {
  try {
    logger.info("List Purchase Entries request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.item_id) filter.item_id = payload.item_id;
    if (payload.from_date || payload.to_date) {
      filter.purchase_date = {};
      if (payload.from_date) filter.purchase_date.$gte = new Date(payload.from_date);
      if (payload.to_date) filter.purchase_date.$lte = new Date(payload.to_date);
    }

    const entries = await PurchaseEntry.find(filter).populate("item_id", "name unit").sort({ purchase_date: -1 }).lean();
    return res.status(200).json({ message: "Purchase entries fetched successfully", data: encryptData(entries) });
  } catch (error) {
    logger.error(`ListEntries error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const Summary = async (req, res) => {
  try {
    logger.info("Purchase Summary request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const match = { delete: false };
    if (payload.from_date || payload.to_date) {
      match.purchase_date = {};
      if (payload.from_date) match.purchase_date.$gte = new Date(payload.from_date);
      if (payload.to_date) match.purchase_date.$lte = new Date(payload.to_date);
    }

    const summary = await PurchaseEntry.aggregate([
      { $match: match },
      { $group: { _id: null, total_amount: { $sum: "$total_amount" }, total_entries: { $sum: 1 }, total_quantity: { $sum: "$quantity" } } },
    ]);

    return res.status(200).json({
      message: "Purchase summary fetched successfully",
      data: encryptData(summary[0] || { total_amount: 0, total_entries: 0, total_quantity: 0 }),
    });
  } catch (error) {
    logger.error(`Summary error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { CreateEntry, ListEntries, Summary };
