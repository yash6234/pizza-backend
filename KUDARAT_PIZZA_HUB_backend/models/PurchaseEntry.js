const mongoose = require("mongoose");

const purchaseEntrySchema = new mongoose.Schema({
  supplier_name: { type: String, required: true },
  item_id: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", required: true },
  quantity: { type: Number, required: true },
  unit_price: { type: Number, required: true },
  total_amount: { type: Number, required: true },
  invoice_number: { type: String },
  purchase_date: { type: Date, required: true, default: Date.now },
  notes: { type: String },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: "Manager" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

purchaseEntrySchema.index({ delete: 1, purchase_date: -1 });
purchaseEntrySchema.index({ item_id: 1, purchase_date: -1 });

const PurchaseEntry = mongoose.models.PurchaseEntry || mongoose.model("PurchaseEntry", purchaseEntrySchema);

module.exports = PurchaseEntry;
