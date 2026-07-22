const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const Floor = require("../models/Floor");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const AddFloor = async (req, res) => {
  try {
    logger.info("Add Floor request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    if (!name) return res.status(400).json({ message: "name is required" });

    const existing = await Floor.findOne({ name, delete: false });
    if (existing) return res.status(409).json({ message: "Floor already exists" });

    const floor = new Floor({
      name,
      description: toOptionalString(payload.description),
      display_order: Number(payload.display_order) || 0,
    });
    await floor.save();

    logger.info(`AUDIT_EVENT: Master Updated - Floor Created - ${result.user.email} - ${floor._id}`);
    return res.status(200).json({ message: "Floor created successfully", data: encryptData(floor) });
  } catch (error) {
    logger.error(`AddFloor error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditFloor = async (req, res) => {
  try {
    logger.info("Edit Floor request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const floor = await Floor.findOne({ _id: payload.floor_id, delete: false });
    if (!floor) return res.status(404).json({ message: "Floor not found" });

    const name = toOptionalString(payload.name);
    const description = toOptionalString(payload.description);
    if (name !== undefined && name !== floor.name) {
      const existing = await Floor.findOne({ name, delete: false, _id: { $ne: floor._id } });
      if (existing) return res.status(409).json({ message: "Floor already exists" });
      floor.name = name;
    }
    if (description !== undefined) floor.description = description;
    if (payload.display_order !== undefined) floor.display_order = Number(payload.display_order) || 0;
    if (payload.active !== undefined) floor.active = Boolean(payload.active);

    await floor.save();
    logger.info(`AUDIT_EVENT: Master Updated - Floor Edited - ${result.user.email} - ${floor._id}`);
    return res.status(200).json({ message: "Floor updated successfully", data: encryptData(floor) });
  } catch (error) {
    logger.error(`EditFloor error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveFloor = async (req, res) => {
  try {
    logger.info("Remove Floor request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const floor = await Floor.findOne({ _id: payload.floor_id, delete: false });
    if (!floor) return res.status(404).json({ message: "Floor not found" });

    floor.active = false;
    floor.delete = true;
    await floor.save();

    logger.info(`AUDIT_EVENT: Master Updated - Floor Removed - ${result.user.email} - ${floor._id}`);
    return res.status(200).json({ message: "Floor removed successfully" });
  } catch (error) {
    logger.error(`RemoveFloor error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListFloors = async (req, res) => {
  try {
    logger.info("List Floors request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const floors = await Floor.find({ delete: false }).sort({ display_order: 1, name: 1 }).lean();
    return res.status(200).json({ message: "Floors fetched successfully", data: encryptData(floors) });
  } catch (error) {
    logger.error(`ListFloors error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { AddFloor, EditFloor, RemoveFloor, ListFloors };
