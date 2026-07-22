const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const SeatingType = require("../models/SeatingType");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const AddSeatingType = async (req, res) => {
  try {
    logger.info("Add Seating Type request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    if (!name) return res.status(400).json({ message: "name is required" });

    const existing = await SeatingType.findOne({ name, delete: false });
    if (existing) return res.status(409).json({ message: "Seating type already exists" });

    const seatingType = new SeatingType({
      name,
      description: toOptionalString(payload.description),
      display_order: Number(payload.display_order) || 0,
    });
    await seatingType.save();

    logger.info(`AUDIT_EVENT: Master Updated - SeatingType Created - ${result.user.email} - ${seatingType._id}`);
    return res.status(200).json({ message: "Seating type created successfully", data: encryptData(seatingType) });
  } catch (error) {
    logger.error(`AddSeatingType error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditSeatingType = async (req, res) => {
  try {
    logger.info("Edit Seating Type request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const seatingType = await SeatingType.findOne({ _id: payload.seating_type_id, delete: false });
    if (!seatingType) return res.status(404).json({ message: "Seating type not found" });

    const name = toOptionalString(payload.name);
    const description = toOptionalString(payload.description);
    if (name !== undefined && name !== seatingType.name) {
      const existing = await SeatingType.findOne({ name, delete: false, _id: { $ne: seatingType._id } });
      if (existing) return res.status(409).json({ message: "Seating type already exists" });
      seatingType.name = name;
    }
    if (description !== undefined) seatingType.description = description;
    if (payload.display_order !== undefined) seatingType.display_order = Number(payload.display_order) || 0;
    if (payload.active !== undefined) seatingType.active = Boolean(payload.active);

    await seatingType.save();
    logger.info(`AUDIT_EVENT: Master Updated - SeatingType Edited - ${result.user.email} - ${seatingType._id}`);
    return res.status(200).json({ message: "Seating type updated successfully", data: encryptData(seatingType) });
  } catch (error) {
    logger.error(`EditSeatingType error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveSeatingType = async (req, res) => {
  try {
    logger.info("Remove Seating Type request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const seatingType = await SeatingType.findOne({ _id: payload.seating_type_id, delete: false });
    if (!seatingType) return res.status(404).json({ message: "Seating type not found" });

    seatingType.active = false;
    seatingType.delete = true;
    await seatingType.save();

    logger.info(`AUDIT_EVENT: Master Updated - SeatingType Removed - ${result.user.email} - ${seatingType._id}`);
    return res.status(200).json({ message: "Seating type removed successfully" });
  } catch (error) {
    logger.error(`RemoveSeatingType error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListSeatingTypes = async (req, res) => {
  try {
    logger.info("List Seating Types request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const seatingTypes = await SeatingType.find({ delete: false }).sort({ display_order: 1, name: 1 }).lean();
    return res.status(200).json({ message: "Seating types fetched successfully", data: encryptData(seatingTypes) });
  } catch (error) {
    logger.error(`ListSeatingTypes error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { AddSeatingType, EditSeatingType, RemoveSeatingType, ListSeatingTypes };
