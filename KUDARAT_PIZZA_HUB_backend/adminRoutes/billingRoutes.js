const express = require("express");
const router = express.Router();
const {
  billingData, inventoryData, GetBill, ListBills,
  CreateBill, AddItem, UpdateItem, RemoveItem,
} = require("../adminControllers/billingController");

router.get("/billing-data/:data", billingData);
router.get("/inventory-data/:data", inventoryData);
router.get("/list/:data", ListBills);
router.get("/fetch-bill/:data", GetBill);
router.get("/create/:data", CreateBill);
router.get("/item/add/:data", AddItem);
router.get("/item/update/:data", UpdateItem);
router.get("/item/remove/:data", RemoveItem);

module.exports = router;
