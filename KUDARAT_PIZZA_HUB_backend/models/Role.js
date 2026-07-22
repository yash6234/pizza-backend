const mongoose = require("mongoose");

const roleSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String },
  permissions: { type: [String], default: [] },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Role = mongoose.models.Role || mongoose.model("Role", roleSchema);

module.exports = Role;
