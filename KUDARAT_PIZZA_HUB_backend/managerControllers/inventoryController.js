const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const InventoryItem = require("../models/InventoryItem");
const InventoryLog = require("../models/InventoryLog");

const applyStockChange = async ({ result, res, type, computeNext }) => {
  const payload = result.data || {};
  const item = await InventoryItem.findOne({ _id: payload.item_id, delete: false, active: true });
  if (!item) return res.status(404).json({ message: "Inventory item not found" });

  const quantity = Number(payload.quantity);
  if (Number.isNaN(quantity) || quantity <= 0) return res.status(400).json({ message: "Invalid quantity" });

  const nextStock = computeNext(item.current_stock, quantity);
  if (nextStock === null) return res.status(400).json({ message: "Insufficient stock" });

  item.current_stock = nextStock;
  await item.save();

  const log = new InventoryLog({
    item_id: item._id,
    type,
    quantity,
    resulting_stock: nextStock,
    notes: payload.notes ? String(payload.notes).trim() : undefined,
    performed_by: result.user._id,
  });
  await log.save();

  logger.info(`AUDIT_EVENT: Inventory Updated - ${type} - ${result.user.email} - ${item._id} - stock=${nextStock}`);
  return res.status(200).json({ message: "Inventory updated successfully", data: encryptData({ item, log }) });
};

const StockIn = async (req, res) => {
  try {
    logger.info("Stock In request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    return applyStockChange({ result, res, type: "in", computeNext: (current, qty) => current + qty });
  } catch (error) {
    logger.error(`StockIn error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const StockOut = async (req, res) => {
  try {
    logger.info("Stock Out request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    return applyStockChange({ result, res, type: "out", computeNext: (current, qty) => (current >= qty ? current - qty : null) });
  } catch (error) {
    logger.error(`StockOut error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RecordConsumption = async (req, res) => {
  try {
    logger.info("Record Consumption request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    return applyStockChange({ result, res, type: "consumption", computeNext: (current, qty) => (current >= qty ? current - qty : null) });
  } catch (error) {
    logger.error(`RecordConsumption error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const AdjustStock = async (req, res) => {
  try {
    logger.info("Adjust Stock request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const item = await InventoryItem.findOne({ _id: payload.item_id, delete: false, active: true });
    if (!item) return res.status(404).json({ message: "Inventory item not found" });

    const newQuantity = Number(payload.new_quantity);
    if (Number.isNaN(newQuantity) || newQuantity < 0) return res.status(400).json({ message: "Invalid new_quantity" });

    const delta = newQuantity - item.current_stock;
    item.current_stock = newQuantity;
    await item.save();

    const log = new InventoryLog({
      item_id: item._id,
      type: "adjustment",
      quantity: delta,
      resulting_stock: newQuantity,
      notes: payload.reason ? String(payload.reason).trim() : undefined,
      performed_by: result.user._id,
    });
    await log.save();

    logger.info(`AUDIT_EVENT: Inventory Updated - adjustment - ${result.user.email} - ${item._id} - stock=${newQuantity}`);
    return res.status(200).json({ message: "Inventory adjusted successfully", data: encryptData({ item, log }) });
  } catch (error) {
    logger.error(`AdjustStock error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListLogs = async (req, res) => {
  try {
    logger.info("List Inventory Logs request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.item_id) filter.item_id = payload.item_id;
    if (payload.type) filter.type = payload.type;

    const logs = await InventoryLog.find(filter).populate("item_id", "name unit").sort({ createdAt: -1 }).lean();
    return res.status(200).json({ message: "Inventory logs fetched successfully", data: encryptData(logs) });
  } catch (error) {
    logger.error(`ListLogs error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const LowStockAlerts = async (req, res) => {
  try {
    logger.info("Low Stock Alerts request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const items = await InventoryItem.find({
      delete: false, active: true,
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    }).populate("category_id", "name").sort({ name: 1 }).lean();

    return res.status(200).json({ message: "Low stock items fetched successfully", data: encryptData(items) });
  } catch (error) {
    logger.error(`LowStockAlerts error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListItems = async (req, res) => {
  try {
    logger.info("List Inventory Items request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const items = await InventoryItem.find({ delete: false, active: true }).populate("category_id", "name").sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Inventory items fetched successfully", data: encryptData(items) });
  } catch (error) {
    logger.error(`ListItems error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { StockIn, StockOut, RecordConsumption, AdjustStock, ListLogs, LowStockAlerts, ListItems };
