const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { AddGalleryImage, ListGallery, AddOffer, ListOffers } = require("../managerControllers/websiteCmsController");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = "uploads/cms_temp/";
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${file.fieldname}${ext}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) return cb(null, true);
    cb(new Error("Invalid file type"));
  },
});

const imageUpload = upload.fields([{ name: "image", maxCount: 1 }]);

router.get("/gallery/add/:data", imageUpload, AddGalleryImage);
router.get("/gallery/list/:data", ListGallery);
router.get("/offer/add/:data", imageUpload, AddOffer);
router.get("/offer/list/:data", ListOffers);

module.exports = router;
