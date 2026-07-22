const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const Table = require("../models/Table");

const ListTables = async (req, res) => {
  try {
    logger.info("List Tables request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const tables = await Table.find({ delete: false, active: true }).sort({ floor: 1, table_number: 1 }).lean();
    return res.status(200).json({ message: "Tables fetched successfully", data: encryptData(tables) });
  } catch (error) {
    logger.error(`ListTables error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const setTableStatus = (status) => async (req, res) => {
  try {
    logger.info(`Set Table Status (${status}) request received from Manager`);
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const table = await Table.findOne({ _id: payload.table_id, delete: false, active: true });
    if (!table) return res.status(404).json({ message: "Table not found" });

    table.status = status;
    await table.save();

    logger.info(`AUDIT_EVENT: Table Status Changed to ${status} - ${result.user.email} - ${table._id}`);
    return res.status(200).json({ message: `Table marked ${status}`, data: encryptData(table) });
  } catch (error) {
    logger.error(`setTableStatus(${status}) error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  ListTables,
  AssignTable: setTableStatus("occupied"),
  ClearTable: setTableStatus("available"),
  ReserveTable: setTableStatus("reserved"),
};
