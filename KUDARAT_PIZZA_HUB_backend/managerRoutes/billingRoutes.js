const express = require("express");
const router = express.Router();
const {
  CreateBill, AddItem, UpdateItem, RemoveItem,
  ApplyDiscount, ApplyTax, AddNote,
  RecordPayment, CancelBill, GetBill, ListBills,
  ListPaymentMethods, ListTaxConfigs,
} = require("../managerControllers/billingController");

router.get("/create/:data", CreateBill);
router.get("/item/add/:data", AddItem);
router.get("/item/update/:data", UpdateItem);
router.get("/item/remove/:data", RemoveItem);
router.get("/discount/:data", ApplyDiscount);
router.get("/tax/:data", ApplyTax);
router.get("/note/:data", AddNote);
router.get("/payment/:data", RecordPayment);
router.get("/cancel/:data", CancelBill);
router.get("/get/:data", GetBill);
router.get("/list/:data", ListBills);
router.get("/payment-methods/:data", ListPaymentMethods);
router.get("/tax-configs/:data", ListTaxConfigs);

module.exports = router;
