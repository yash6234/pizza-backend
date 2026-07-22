const mongoose = require("mongoose");

const websiteSchema = new mongoose.Schema({
  meta_title: { type: String },
  meta_description: { type: String },
  meta_keywords: { type: [String], default: [] },
  theme_color: { type: String },
  hero_heading: { type: String },
  hero_subheading: { type: String },
  about_us_title: { type: String },
  about_us_content: { type: String },
  social_links: {
    facebook: { type: String },
    instagram: { type: String },
    twitter: { type: String },
    youtube: { type: String },
    whatsapp: { type: String },
  },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
}, { timestamps: true });

const Website = mongoose.models.Website || mongoose.model("Website", websiteSchema);

module.exports = Website;
