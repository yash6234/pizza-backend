const mongoose = require("mongoose");

const inventoryItemSchema = new mongoose.Schema({
  category_id: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryCategory", required: true },
  name: { type: String, required: true },
  unit: { type: String, required: true },
  current_stock: { type: Number, default: 0 },
  low_stock_threshold: { type: Number, default: 0 },
  purchase_price: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const InventoryItem = mongoose.models.InventoryItem || mongoose.model("InventoryItem", inventoryItemSchema);

module.exports = InventoryItem;
