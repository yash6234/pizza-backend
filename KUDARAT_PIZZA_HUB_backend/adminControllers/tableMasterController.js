const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const Table = require("../models/Table");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const AddTable = async (req, res) => {
  try {
    logger.info("Add Table request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const floor = toOptionalString(payload.floor);
    const tableNumber = toOptionalString(payload.table_number);

    if (!floor) return res.status(400).json({ message: "floor is required" });
    if (!tableNumber) return res.status(400).json({ message: "table_number is required" });

    const existing = await Table.findOne({ floor, table_number: tableNumber, delete: false });
    if (existing) return res.status(409).json({ message: "Table already exists on this floor" });

    const table = new Table({
      floor,
      table_number: tableNumber,
      seating_capacity: Number(payload.seating_capacity) || 2,
    });
    await table.save();

    logger.info(`AUDIT_EVENT: Master Updated - Table Created - ${result.user.email} - ${table._id}`);
    return res.status(200).json({ message: "Table created successfully", data: encryptData(table) });
  } catch (error) {
    logger.error(`AddTable error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditTable = async (req, res) => {
  try {
    logger.info("Edit Table request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const table = await Table.findOne({ _id: payload.table_id, delete: false });
    if (!table) return res.status(404).json({ message: "Table not found" });

    const floor = toOptionalString(payload.floor);
    const tableNumber = toOptionalString(payload.table_number);
    if (floor !== undefined) table.floor = floor;
    if (tableNumber !== undefined) table.table_number = tableNumber;
    if (payload.seating_capacity !== undefined) table.seating_capacity = Number(payload.seating_capacity) || table.seating_capacity;
    if (payload.active !== undefined) table.active = Boolean(payload.active);

    await table.save();
    logger.info(`AUDIT_EVENT: Master Updated - Table Edited - ${result.user.email} - ${table._id}`);
    return res.status(200).json({ message: "Table updated successfully", data: encryptData(table) });
  } catch (error) {
    logger.error(`EditTable error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveTable = async (req, res) => {
  try {
    logger.info("Remove Table request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const table = await Table.findOne({ _id: payload.table_id, delete: false });
    if (!table) return res.status(404).json({ message: "Table not found" });

    table.active = false;
    table.delete = true;
    await table.save();

    logger.info(`AUDIT_EVENT: Master Updated - Table Removed - ${result.user.email} - ${table._id}`);
    return res.status(200).json({ message: "Table removed successfully" });
  } catch (error) {
    logger.error(`RemoveTable error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListTables = async (req, res) => {
  try {
    logger.info("List Tables request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const tables = await Table.find({ delete: false }).sort({ floor: 1, table_number: 1 }).lean();
    return res.status(200).json({ message: "Tables fetched successfully", data: encryptData(tables) });
  } catch (error) {
    logger.error(`ListTables error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { AddTable, EditTable, RemoveTable, ListTables };
