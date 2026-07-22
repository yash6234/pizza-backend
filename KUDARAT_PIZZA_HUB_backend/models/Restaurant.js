const mongoose = require("mongoose");

const businessHourSchema = new mongoose.Schema({
  day: {
    type: String,
    enum: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
    required: true,
  },
  open_time: { type: String },
  close_time: { type: String },
  is_closed: { type: Boolean, default: false },
}, { _id: false });

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  tagline: { type: String },
  description: { type: String },
  gstin: { type: String },
  registration_number: { type: String },
  cuisine_type: { type: [String], default: [] },
  phone: { type: String },
  email: { type: String },
  address_line1: { type: String },
  address_line2: { type: String },
  city: { type: String },
  state: { type: String },
  pincode: { type: String },
  country: { type: String, default: "India" },
  google_maps_link: { type: String },
  logo: { type: String },
  business_hours: { type: [businessHourSchema], default: [] },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Restaurant = mongoose.models.Restaurant || mongoose.model("Restaurant", restaurantSchema);

module.exports = Restaurant;
