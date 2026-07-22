const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { ViewRestaurant, EditRestaurant } = require("../adminControllers/restaurantController");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = "uploads/restaurant_logo/";
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${file.fieldname}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) {
      return cb(null, true);
    }
    cb(new Error("Invalid file type"));
  },
});

router.get("/view/:data", ViewRestaurant);
router.get("/edit/:data", upload.fields([{ name: "logo", maxCount: 1 }]), EditRestaurant);

module.exports = router;
