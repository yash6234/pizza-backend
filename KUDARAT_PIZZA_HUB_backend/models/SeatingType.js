const mongoose = require("mongoose");

const seatingTypeSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String },
  display_order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const SeatingType = mongoose.models.SeatingType || mongoose.model("SeatingType", seatingTypeSchema);

module.exports = SeatingType;
