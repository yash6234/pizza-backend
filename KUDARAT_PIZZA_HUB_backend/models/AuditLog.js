const mongoose = require("mongoose");

// Read-only view over the `logs` collection Winston (utils/logger.js) already writes to.
// Schema-less by design - the document shape is owned by winston-mongodb, not by us.
const auditLogSchema = new mongoose.Schema({}, { strict: false, collection: "logs" });

const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema, "logs");

module.exports = AuditLog;
