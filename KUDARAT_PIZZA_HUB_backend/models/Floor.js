const mongoose = require("mongoose");

const floorSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String },
  display_order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Floor = mongoose.models.Floor || mongoose.model("Floor", floorSchema);

module.exports = Floor;
