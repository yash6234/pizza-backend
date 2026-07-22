const mongoose = require("mongoose");

const tableSchema = new mongoose.Schema({
  floor: { type: String, required: true },
  table_number: { type: String, required: true },
  seating_capacity: { type: Number, required: true, default: 2 },
  status: { type: String, enum: ["available", "occupied", "reserved"], default: "available" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

tableSchema.index({ floor: 1, table_number: 1 }, { unique: true });

const Table = mongoose.models.Table || mongoose.model("Table", tableSchema);

module.exports = Table;
