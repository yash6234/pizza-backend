const fs = require("fs");
const path = require("path");
const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest, validateManagerRequestPost } = require("../middlewares/managerValidation");
const { MODULES, requirePermission } = require("../middlewares/checkPermission");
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

const authorizeCms = async (req, res) => {
  const result = await validateManagerRequest(req, res);
  if (result.error) return { error: true, status: result.status, message: result.message };

  const permissionCheck = requirePermission(result.user, MODULES.WEBSITE_CMS);
  if (permissionCheck.error) return permissionCheck;

  return result;
};

const authorizeCmsPost = async (req, res) => {
  const result = await validateManagerRequestPost(req, res);
  if (result.error) return { error: true, status: result.status, message: result.message };

  const permissionCheck = requirePermission(result.user, MODULES.WEBSITE_CMS);
  if (permissionCheck.error) return permissionCheck;

  return { ...result, data: result.managerData };
};

const AddGalleryImage = async (req, res) => {
  try {
    logger.info("Add Gallery Image request received from Manager");
    const auth = await authorizeCmsPost(req, res);
    if (auth.error) return res.status(auth.status).json({ message: auth.message });

    const payload = auth.data || {};
    const image = new Gallery({ caption: toOptionalString(payload.caption), display_order: Number(payload.display_order) || 0, image: "" });

    const fileName = renameImage(GALLERY_IMAGE_DIR, "gallery", image._id, req.files || {});
    if (!fileName) return res.status(400).json({ message: "image file is required" });
    image.image = fileName;
    await image.save();

    logger.info(`AUDIT_EVENT: Website Updated - Gallery Image Added - ${auth.user.email}`);
    return res.status(200).json({ message: "Gallery image added successfully", data: encryptData(image) });
  } catch (error) {
    logger.error(`AddGalleryImage error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListGallery = async (req, res) => {
  try {
    logger.info("List Gallery request received from Manager");
    const auth = await authorizeCms(req, res);
    if (auth.error) return res.status(auth.status).json({ message: auth.message });

    const images = await Gallery.find({ delete: false }).sort({ display_order: 1, createdAt: -1 }).lean();
    return res.status(200).json({ message: "Gallery fetched successfully", data: encryptData(images) });
  } catch (error) {
    logger.error(`ListGallery error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const AddOffer = async (req, res) => {
  try {
    logger.info("Add Offer request received from Manager");
    const auth = await authorizeCmsPost(req, res);
    if (auth.error) return res.status(auth.status).json({ message: auth.message });

    const payload = auth.data || {};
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

    logger.info(`AUDIT_EVENT: Website Updated - Offer Created - ${auth.user.email}`);
    return res.status(200).json({ message: "Offer created successfully", data: encryptData(offer) });
  } catch (error) {
    logger.error(`AddOffer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListOffers = async (req, res) => {
  try {
    logger.info("List Offers request received from Manager");
    const auth = await authorizeCms(req, res);
    if (auth.error) return res.status(auth.status).json({ message: auth.message });

    const offers = await Offer.find({ delete: false }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ message: "Offers fetched successfully", data: encryptData(offers) });
  } catch (error) {
    logger.error(`ListOffers error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { AddGalleryImage, ListGallery, AddOffer, ListOffers };
