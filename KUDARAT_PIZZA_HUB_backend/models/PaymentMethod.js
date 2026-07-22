const mongoose = require("mongoose");

const paymentMethodSchema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const PaymentMethod = mongoose.models.PaymentMethod || mongoose.model("PaymentMethod", paymentMethodSchema);

module.exports = PaymentMethod;
