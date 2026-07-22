const mongoose = require("mongoose");

const menuCategorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  image: { type: String },
  display_order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const MenuCategory = mongoose.models.MenuCategory || mongoose.model("MenuCategory", menuCategorySchema);

module.exports = MenuCategory;
