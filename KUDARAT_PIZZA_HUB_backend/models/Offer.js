const mongoose = require("mongoose");

const offerSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String },
  image: { type: String },
  discount_text: { type: String },
  valid_from: { type: Date },
  valid_to: { type: Date },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Offer = mongoose.models.Offer || mongoose.model("Offer", offerSchema);

module.exports = Offer;
