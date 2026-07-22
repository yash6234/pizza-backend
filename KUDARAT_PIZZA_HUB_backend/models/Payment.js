const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  bill_id: { type: mongoose.Schema.Types.ObjectId, ref: "Bill", required: true },
  payment_method_id: { type: mongoose.Schema.Types.ObjectId, ref: "PaymentMethod", required: true },
  amount: { type: Number, required: true },
  received_by: { type: mongoose.Schema.Types.ObjectId, ref: "Manager" },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);

module.exports = Payment;
