const mongoose = require("mongoose");

const gallerySchema = new mongoose.Schema({
  image: { type: String, required: true },
  caption: { type: String },
  display_order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Gallery = mongoose.models.Gallery || mongoose.model("Gallery", gallerySchema);

module.exports = Gallery;
