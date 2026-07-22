const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
}, { _id: false });

const menuItemSchema = new mongoose.Schema({
  category_id: { type: mongoose.Schema.Types.ObjectId, ref: "MenuCategory", required: true },
  name: { type: String, required: true },
  description: { type: String },
  image: { type: String },
  price: { type: Number, required: true },
  variants: { type: [variantSchema], default: [] },
  is_veg: { type: Boolean, default: true },
  is_available: { type: Boolean, default: true },
  tags: { type: [String], default: [] },
  display_order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const MenuItem = mongoose.models.MenuItem || mongoose.model("MenuItem", menuItemSchema);

module.exports = MenuItem;
