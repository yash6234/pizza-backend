const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const AuditLog = require("../models/AuditLog");

const ListLogs = async (req, res) => {
  try {
    logger.info("List Audit Logs request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const page = Math.max(Number(payload.page) || 1, 1);
    const limit = Math.min(Math.max(Number(payload.limit) || 50, 1), 200);

    const filter = {};
    if (payload.level) filter.level = payload.level;
    if (payload.audit_only) filter.message = /^AUDIT_EVENT:/;
    else if (payload.keyword) filter.message = new RegExp(String(payload.keyword).trim(), "i");

    if (payload.from_date || payload.to_date) {
      filter.timestamp = {};
      if (payload.from_date) filter.timestamp.$gte = new Date(payload.from_date);
      if (payload.to_date) filter.timestamp.$lte = new Date(payload.to_date);
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ timestamp: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      message: "Audit logs fetched successfully",
      data: encryptData({ logs, total, page, limit }),
    });
  } catch (error) {
    logger.error(`ListLogs error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { ListLogs };
