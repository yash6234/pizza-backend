const { logger } = require("../utils/logger");
const Restaurant = require("../models/Restaurant");
const Website = require("../models/Website");
const MenuCategory = require("../models/MenuCategory");
const MenuItem = require("../models/MenuItem");
const Gallery = require("../models/Gallery");
const Offer = require("../models/Offer");

const RESTAURANT_SELECT = "name tagline description cuisine_type phone email address_line1 address_line2 city state pincode country google_maps_link logo business_hours";

const Home = async (req, res) => {
  try {
    logger.info("Public Home request received");
    const [restaurant, website, offers] = await Promise.all([
      Restaurant.findOne({ delete: false, active: true }).select(RESTAURANT_SELECT).lean(),
      Website.findOne({ delete: false, active: true }).select("hero_heading hero_subheading theme_color social_links").lean(),
      Offer.find({ delete: false, active: true }).sort({ createdAt: -1 }).limit(6).lean(),
    ]);

    return res.status(200).json({
      message: "Home content fetched successfully",
      data: { restaurant: restaurant || {}, website: website || {}, offers },
    });
  } catch (error) {
    logger.error(`Public Home error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const About = async (req, res) => {
  try {
    logger.info("Public About request received");
    const [restaurant, website] = await Promise.all([
      Restaurant.findOne({ delete: false, active: true }).select(RESTAURANT_SELECT).lean(),
      Website.findOne({ delete: false, active: true }).select("about_us_title about_us_content").lean(),
    ]);

    return res.status(200).json({
      message: "About content fetched successfully",
      data: { restaurant: restaurant || {}, about: website || {} },
    });
  } catch (error) {
    logger.error(`Public About error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const Menu = async (req, res) => {
  try {
    logger.info("Public Menu request received");
    const categories = await MenuCategory.find({ delete: false, active: true }).sort({ display_order: 1, name: 1 }).lean();
    const items = await MenuItem.find({ delete: false, active: true, is_available: true }).sort({ display_order: 1, name: 1 }).lean();

    const menu = categories.map((category) => ({
      ...category,
      items: items.filter((item) => String(item.category_id) === String(category._id)),
    }));

    return res.status(200).json({ message: "Menu fetched successfully", data: menu });
  } catch (error) {
    logger.error(`Public Menu error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const GalleryList = async (req, res) => {
  try {
    logger.info("Public Gallery request received");
    const images = await Gallery.find({ delete: false, active: true }).sort({ display_order: 1, createdAt: -1 }).select("image caption").lean();
    return res.status(200).json({ message: "Gallery fetched successfully", data: images });
  } catch (error) {
    logger.error(`Public Gallery error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const OffersList = async (req, res) => {
  try {
    logger.info("Public Offers request received");
    const now = new Date();
    const offers = await Offer.find({
      delete: false, active: true,
      $and: [
        { $or: [{ valid_from: null }, { valid_from: { $exists: false } }, { valid_from: { $lte: now } }] },
        { $or: [{ valid_to: null }, { valid_to: { $exists: false } }, { valid_to: { $gte: now } }] },
      ],
    }).sort({ createdAt: -1 }).lean();

    return res.status(200).json({ message: "Offers fetched successfully", data: offers });
  } catch (error) {
    logger.error(`Public Offers error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const Contact = async (req, res) => {
  try {
    logger.info("Public Contact request received");
    const [restaurant, website] = await Promise.all([
      Restaurant.findOne({ delete: false, active: true }).select(RESTAURANT_SELECT).lean(),
      Website.findOne({ delete: false, active: true }).select("social_links").lean(),
    ]);

    return res.status(200).json({
      message: "Contact info fetched successfully",
      data: { ...(restaurant || {}), social_links: website?.social_links || {} },
    });
  } catch (error) {
    logger.error(`Public Contact error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { Home, About, Menu, GalleryList, OffersList, Contact };
