const mongoose = require("mongoose");

const inventoryLogSchema = new mongoose.Schema({
  item_id: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", required: true },
  type: { type: String, enum: ["in", "out", "adjustment", "consumption"], required: true },
  quantity: { type: Number, required: true },
  resulting_stock: { type: Number, required: true },
  notes: { type: String },
  performed_by: { type: mongoose.Schema.Types.ObjectId, ref: "Manager" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

inventoryLogSchema.index({ item_id: 1, delete: 1, createdAt: -1 });
inventoryLogSchema.index({ delete: 1, createdAt: -1 });

const InventoryLog = mongoose.models.InventoryLog || mongoose.model("InventoryLog", inventoryLogSchema);

module.exports = InventoryLog;
