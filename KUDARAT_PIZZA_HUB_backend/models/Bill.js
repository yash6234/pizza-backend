const mongoose = require("mongoose");

const billItemSchema = new mongoose.Schema({
  menu_item_id: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true },
  name: { type: String, required: true },
  variant_name: { type: String },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, default: 1 },
  amount: { type: Number, required: true },
  notes: { type: String },
});

const billSchema = new mongoose.Schema({
  bill_number: { type: String, required: true, unique: true },
  table_id: { type: mongoose.Schema.Types.ObjectId, ref: "Table" },
  reservation_id: { type: mongoose.Schema.Types.ObjectId, ref: "Reservation" },
  customer_id: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
  order_type: { type: String, enum: ["dine_in", "takeaway", "delivery"], default: "dine_in" },
  items: { type: [billItemSchema], default: [] },
  subtotal: { type: Number, default: 0 },
  discount_type: { type: String, enum: ["flat", "percentage"], default: "flat" },
  discount_value: { type: Number, default: 0 },
  discount_amount: { type: Number, default: 0 },
  tax_config_id: { type: mongoose.Schema.Types.ObjectId, ref: "TaxConfig" },
  tax_percentage: { type: Number, default: 0 },
  tax_amount: { type: Number, default: 0 },
  total_amount: { type: Number, default: 0 },
  paid_amount: { type: Number, default: 0 },
  notes: { type: String },
  status: { type: String, enum: ["open", "paid", "cancelled"], default: "open" },
  cancel_reason: { type: String },
  created_by: { type: mongoose.Schema.Types.ObjectId },
  created_by_role: { type: String, enum: ["admin", "manager"], default: "manager" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

billSchema.index({ delete: 1, status: 1, createdAt: -1 });
billSchema.index({ delete: 1, createdAt: -1 });

const Bill = mongoose.models.Bill || mongoose.model("Bill", billSchema);

module.exports = Bill;
