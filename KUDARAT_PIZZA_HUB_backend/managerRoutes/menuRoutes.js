const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const {
  AddCategory, EditCategory, RemoveCategory, ListCategories,
  AddItem, EditItem, RemoveItem, ListItems,
} = require("../managerControllers/menuController");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = "uploads/menu_temp/";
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
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) return cb(null, true);
    cb(new Error("Invalid file type"));
  },
});

const imageUpload = upload.fields([{ name: "image", maxCount: 1 }]);

router.get("/category/add/:data", imageUpload, AddCategory);
router.get("/category/edit/:data", imageUpload, EditCategory);
router.get("/category/remove/:data", RemoveCategory);
router.get("/category/list/:data", ListCategories);

router.get("/item/add/:data", imageUpload, AddItem);
router.get("/item/edit/:data", imageUpload, EditItem);
router.get("/item/remove/:data", RemoveItem);
router.get("/item/list/:data", ListItems);

module.exports = router;
