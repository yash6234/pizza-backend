const mongoose = require("mongoose");

const reservationSchema = new mongoose.Schema({
  customer_name: { type: String, required: true },
  customer_mobile: { type: String, required: true },
  table_id: { type: mongoose.Schema.Types.ObjectId, ref: "Table", required: true },
  party_size: { type: Number, required: true, default: 1 },
  reservation_date: { type: String, required: true }, // YYYY-MM-DD
  reservation_time: { type: String, required: true }, // HH:mm
  status: { type: String, enum: ["confirmed", "seated", "cancelled", "completed"], default: "confirmed" },
  notes: { type: String },
  bill_id: { type: mongoose.Schema.Types.ObjectId, ref: "Bill" },
  created_by: { type: mongoose.Schema.Types.ObjectId },
  created_by_role: { type: String, enum: ["admin", "manager"], default: "manager" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

reservationSchema.index({ table_id: 1, reservation_date: 1, reservation_time: 1 });
reservationSchema.index({ delete: 1, createdAt: -1 });

const Reservation = mongoose.models.Reservation || mongoose.model("Reservation", reservationSchema);

module.exports = Reservation;
