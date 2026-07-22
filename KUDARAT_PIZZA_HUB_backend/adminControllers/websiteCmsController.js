const fs = require("fs");
const path = require("path");
const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest, validateAdminRequestPost } = require("../middlewares/adminValidation");
const Gallery = require("../models/Gallery");
const Offer = require("../models/Offer");

const GALLERY_IMAGE_DIR = path.join(__dirname, "../uploads/gallery");
const OFFER_IMAGE_DIR = path.join(__dirname, "../uploads/offers");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const renameImage = (dir, prefix, id, files = {}, fieldName = "image") => {
  const uploaded = files[fieldName]?.[0];
  if (!uploaded) return null;

  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(uploaded.originalname || uploaded.filename || "").toLowerCase() || ".jpg";
  const newFileName = `${prefix}_${id.toString()}${ext}`;
  const newFilePath = path.join(dir, newFileName);

  if (fs.existsSync(newFilePath)) fs.unlinkSync(newFilePath);
  fs.renameSync(uploaded.path, newFilePath);
  return newFileName;
};

const deleteImageIfExists = (dir, fileName) => {
  if (!fileName) return;
  const filePath = path.join(dir, fileName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};

// ---------- Gallery ----------

const AddGalleryImage = async (req, res) => {
  try {
    logger.info("Add Gallery Image request received from Admin");
    const result = await validateAdminRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.adminData || {};
    const image = new Gallery({
      caption: toOptionalString(payload.caption),
      display_order: Number(payload.display_order) || 0,
      image: "",
    });

    const fileName = renameImage(GALLERY_IMAGE_DIR, "gallery", image._id, req.files || {});
    if (!fileName) return res.status(400).json({ message: "image file is required" });
    image.image = fileName;
    await image.save();

    logger.info(`AUDIT_EVENT: Website Updated - Gallery Image Added - ${result.user.email} - ${image._id}`);
    return res.status(200).json({ message: "Gallery image added successfully", data: encryptData(image) });
  } catch (error) {
    logger.error(`AddGalleryImage error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveGalleryImage = async (req, res) => {
  try {
    logger.info("Remove Gallery Image request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const image = await Gallery.findOne({ _id: payload.gallery_id, delete: false });
    if (!image) return res.status(404).json({ message: "Gallery image not found" });

    image.active = false;
    image.delete = true;
    await image.save();

    logger.info(`AUDIT_EVENT: Website Updated - Gallery Image Removed - ${result.user.email} - ${image._id}`);
    return res.status(200).json({ message: "Gallery image removed successfully" });
  } catch (error) {
    logger.error(`RemoveGalleryImage error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListGallery = async (req, res) => {
  try {
    logger.info("List Gallery request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const images = await Gallery.find({ delete: false }).sort({ display_order: 1, createdAt: -1 }).lean();
    return res.status(200).json({ message: "Gallery fetched successfully", data: encryptData(images) });
  } catch (error) {
    logger.error(`ListGallery error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

// ---------- Offers ----------

const AddOffer = async (req, res) => {
  try {
    logger.info("Add Offer request received from Admin");
    const result = await validateAdminRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.adminData || {};
    const title = toOptionalString(payload.title);
    if (!title) return res.status(400).json({ message: "title is required" });

    const offer = new Offer({
      title,
      description: toOptionalString(payload.description),
      discount_text: toOptionalString(payload.discount_text),
      valid_from: payload.valid_from ? new Date(payload.valid_from) : undefined,
      valid_to: payload.valid_to ? new Date(payload.valid_to) : undefined,
    });

    const fileName = renameImage(OFFER_IMAGE_DIR, "offer", offer._id, req.files || {});
    if (fileName) offer.image = fileName;
    await offer.save();

    logger.info(`AUDIT_EVENT: Website Updated - Offer Created - ${result.user.email} - ${offer._id}`);
    return res.status(200).json({ message: "Offer created successfully", data: encryptData(offer) });
  } catch (error) {
    logger.error(`AddOffer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditOffer = async (req, res) => {
  try {
    logger.info("Edit Offer request received from Admin");
    const result = await validateAdminRequestPost(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.adminData || {};
    const offer = await Offer.findOne({ _id: payload.offer_id, delete: false });
    if (!offer) return res.status(404).json({ message: "Offer not found" });

    const title = toOptionalString(payload.title);
    const description = toOptionalString(payload.description);
    const discountText = toOptionalString(payload.discount_text);
    if (title !== undefined) offer.title = title;
    if (description !== undefined) offer.description = description;
    if (discountText !== undefined) offer.discount_text = discountText;
    if (payload.valid_from !== undefined) offer.valid_from = new Date(payload.valid_from);
    if (payload.valid_to !== undefined) offer.valid_to = new Date(payload.valid_to);
    if (payload.active !== undefined) offer.active = Boolean(payload.active);

    const fileName = renameImage(OFFER_IMAGE_DIR, "offer", offer._id, req.files || {});
    if (fileName) {
      deleteImageIfExists(OFFER_IMAGE_DIR, offer.image !== fileName ? offer.image : null);
      offer.image = fileName;
    }

    await offer.save();
    logger.info(`AUDIT_EVENT: Website Updated - Offer Edited - ${result.user.email} - ${offer._id}`);
    return res.status(200).json({ message: "Offer updated successfully", data: encryptData(offer) });
  } catch (error) {
    logger.error(`EditOffer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveOffer = async (req, res) => {
  try {
    logger.info("Remove Offer request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const offer = await Offer.findOne({ _id: payload.offer_id, delete: false });
    if (!offer) return res.status(404).json({ message: "Offer not found" });

    offer.active = false;
    offer.delete = true;
    await offer.save();

    logger.info(`AUDIT_EVENT: Website Updated - Offer Removed - ${result.user.email} - ${offer._id}`);
    return res.status(200).json({ message: "Offer removed successfully" });
  } catch (error) {
    logger.error(`RemoveOffer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListOffers = async (req, res) => {
  try {
    logger.info("List Offers request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const offers = await Offer.find({ delete: false }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ message: "Offers fetched successfully", data: encryptData(offers) });
  } catch (error) {
    logger.error(`ListOffers error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  AddGalleryImage, RemoveGalleryImage, ListGallery,
  AddOffer, EditOffer, RemoveOffer, ListOffers,
};
