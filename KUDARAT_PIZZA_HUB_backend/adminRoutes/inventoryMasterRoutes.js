const express = require("express");
const router = express.Router();
const {
  AddCategory, EditCategory, RemoveCategory, ListCategories,
  AddItem, EditItem, RemoveItem, ListItems,
} = require("../adminControllers/inventoryMasterController");

router.get("/category/add/:data", AddCategory);
router.get("/category/edit/:data", EditCategory);
router.get("/category/remove/:data", RemoveCategory);
router.get("/category/list/:data", ListCategories);

router.get("/item/add/:data", AddItem);
router.get("/item/edit/:data", EditItem);
router.get("/item/remove/:data", RemoveItem);
router.get("/item/list/:data", ListItems);

module.exports = router;
