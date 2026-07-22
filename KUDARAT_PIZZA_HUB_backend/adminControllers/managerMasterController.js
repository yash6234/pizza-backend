const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const Manager = require("../models/Manager");
const Role = require("../models/Role");

const MANAGER_SELECT = "name email mobile_no date_of_birth gender photo role_id permissions active isVerified createdAt updatedAt";

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const ALLOWED_GENDERS = new Set(["male", "female", "other"]);

// ---------- Roles ----------

const AddRole = async (req, res) => {
  try {
    logger.info("Add Role request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    if (!name) return res.status(400).json({ message: "name is required" });

    const existing = await Role.findOne({ name, delete: false });
    if (existing) return res.status(409).json({ message: "Role already exists" });

    const role = new Role({
      name,
      description: toOptionalString(payload.description),
      permissions: Array.isArray(payload.permissions) ? payload.permissions.map(String) : [],
    });
    await role.save();

    logger.info(`AUDIT_EVENT: Master Updated - Role Created - ${result.user.email} - ${role._id}`);
    return res.status(200).json({ message: "Role created successfully", data: encryptData(role) });
  } catch (error) {
    logger.error(`AddRole error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditRole = async (req, res) => {
  try {
    logger.info("Edit Role request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const role = await Role.findOne({ _id: payload.role_id, delete: false });
    if (!role) return res.status(404).json({ message: "Role not found" });

    const name = toOptionalString(payload.name);
    const description = toOptionalString(payload.description);
    if (name !== undefined) role.name = name;
    if (description !== undefined) role.description = description;
    if (Array.isArray(payload.permissions)) role.permissions = payload.permissions.map(String);
    if (payload.active !== undefined) role.active = Boolean(payload.active);

    await role.save();
    logger.info(`AUDIT_EVENT: Master Updated - Role Edited - ${result.user.email} - ${role._id}`);
    return res.status(200).json({ message: "Role updated successfully", data: encryptData(role) });
  } catch (error) {
    logger.error(`EditRole error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveRole = async (req, res) => {
  try {
    logger.info("Remove Role request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const role = await Role.findOne({ _id: payload.role_id, delete: false });
    if (!role) return res.status(404).json({ message: "Role not found" });

    role.active = false;
    role.delete = true;
    await role.save();

    logger.info(`AUDIT_EVENT: Master Updated - Role Removed - ${result.user.email} - ${role._id}`);
    return res.status(200).json({ message: "Role removed successfully" });
  } catch (error) {
    logger.error(`RemoveRole error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListRoles = async (req, res) => {
  try {
    logger.info("List Roles request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const roles = await Role.find({ delete: false }).sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Roles fetched successfully", data: encryptData(roles) });
  } catch (error) {
    logger.error(`ListRoles error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

// ---------- Managers ----------

const AddManager = async (req, res) => {
  try {
    logger.info("Add Manager request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    const email = toOptionalString(payload.email)?.toLowerCase();
    const mobileNo = toOptionalString(payload.mobile_no);
    const password = toOptionalString(payload.password);
    const gender = toOptionalString(payload.gender)?.toLowerCase();

    if (!name || !email || !mobileNo || !password) {
      return res.status(400).json({ message: "name, email, mobile_no and password are required" });
    }
    if (gender !== undefined && !ALLOWED_GENDERS.has(gender)) {
      return res.status(400).json({ message: "Invalid gender" });
    }

    const existing = await Manager.findOne({ $or: [{ email }, { mobile_no: mobileNo }] });
    if (existing) return res.status(409).json({ message: "Manager with this email or mobile number already exists" });

    let permissions = [];
    let roleId;
    if (payload.role_id) {
      const role = await Role.findOne({ _id: payload.role_id, delete: false });
      if (!role) return res.status(404).json({ message: "Role not found" });
      roleId = role._id;
      permissions = role.permissions;
    }
    if (Array.isArray(payload.permissions)) {
      permissions = payload.permissions.map(String);
    }

    const manager = new Manager({
      name,
      email,
      mobile_no: mobileNo,
      password,
      gender,
      date_of_birth: payload.date_of_birth ? new Date(payload.date_of_birth) : undefined,
      role_id: roleId,
      permissions,
      isVerified: true,
      active: true,
    });
    await manager.save();

    logger.info(`AUDIT_EVENT: Master Updated - Manager Created - ${result.user.email} - ${manager._id}`);
    const created = await Manager.findById(manager._id).select(MANAGER_SELECT).lean();
    return res.status(200).json({ message: "Manager created successfully", data: encryptData(created) });
  } catch (error) {
    logger.error(`AddManager error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditManager = async (req, res) => {
  try {
    logger.info("Edit Manager request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const manager = await Manager.findOne({ _id: payload.manager_id, delete: false });
    if (!manager) return res.status(404).json({ message: "Manager not found" });

    const name = toOptionalString(payload.name);
    const email = toOptionalString(payload.email)?.toLowerCase();
    const mobileNo = toOptionalString(payload.mobile_no);
    const gender = toOptionalString(payload.gender)?.toLowerCase();

    if (gender !== undefined && !ALLOWED_GENDERS.has(gender)) {
      return res.status(400).json({ message: "Invalid gender" });
    }

    if (name !== undefined) manager.name = name;

    if (email !== undefined && email !== manager.email) {
      const existingEmail = await Manager.findOne({ email, _id: { $ne: manager._id } }).lean();
      if (existingEmail) return res.status(409).json({ message: "Email already exists" });
      manager.email = email;
    }

    if (mobileNo !== undefined && mobileNo !== manager.mobile_no) {
      const existingMobile = await Manager.findOne({ mobile_no: mobileNo, _id: { $ne: manager._id } }).lean();
      if (existingMobile) return res.status(409).json({ message: "Mobile number already exists" });
      manager.mobile_no = mobileNo;
    }

    if (gender !== undefined) manager.gender = gender;
    if (payload.date_of_birth !== undefined) manager.date_of_birth = new Date(payload.date_of_birth);

    if (payload.role_id !== undefined) {
      if (payload.role_id === null) {
        manager.role_id = undefined;
      } else {
        const role = await Role.findOne({ _id: payload.role_id, delete: false });
        if (!role) return res.status(404).json({ message: "Role not found" });
        manager.role_id = role._id;
        if (!Array.isArray(payload.permissions)) manager.permissions = role.permissions;
      }
    }

    if (Array.isArray(payload.permissions)) manager.permissions = payload.permissions.map(String);

    if (payload.password) manager.password = String(payload.password);
    if (payload.active !== undefined) manager.active = Boolean(payload.active);

    await manager.save();

    logger.info(`AUDIT_EVENT: Master Updated - Manager Edited - ${result.user.email} - ${manager._id}`);
    const updated = await Manager.findById(manager._id).select(MANAGER_SELECT).lean();
    return res.status(200).json({ message: "Manager updated successfully", data: encryptData(updated) });
  } catch (error) {
    logger.error(`EditManager error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveManager = async (req, res) => {
  try {
    logger.info("Remove Manager request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const manager = await Manager.findOne({ _id: payload.manager_id, delete: false });
    if (!manager) return res.status(404).json({ message: "Manager not found" });

    manager.active = false;
    manager.delete = true;
    await manager.save();

    logger.info(`AUDIT_EVENT: Master Updated - Manager Removed - ${result.user.email} - ${manager._id}`);
    return res.status(200).json({ message: "Manager removed successfully" });
  } catch (error) {
    logger.error(`RemoveManager error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListManagers = async (req, res) => {
  try {
    logger.info("List Managers request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const managers = await Manager.find({ delete: false }).select(MANAGER_SELECT).populate("role_id", "name").sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Managers fetched successfully", data: encryptData(managers) });
  } catch (error) {
    logger.error(`ListManagers error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const GetManager = async (req, res) => {
  try {
    logger.info("Get Manager request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const manager = await Manager.findOne({ _id: payload.manager_id, delete: false }).select(MANAGER_SELECT).populate("role_id", "name permissions").lean();
    if (!manager) return res.status(404).json({ message: "Manager not found" });

    return res.status(200).json({ message: "Manager fetched successfully", data: encryptData(manager) });
  } catch (error) {
    logger.error(`GetManager error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  AddRole, EditRole, RemoveRole, ListRoles,
  AddManager, EditManager, RemoveManager, ListManagers, GetManager,
};
