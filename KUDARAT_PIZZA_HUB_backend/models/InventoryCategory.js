const mongoose = require("mongoose");

const inventoryCategorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const InventoryCategory = mongoose.models.InventoryCategory || mongoose.model("InventoryCategory", inventoryCategorySchema);

module.exports = InventoryCategory;
