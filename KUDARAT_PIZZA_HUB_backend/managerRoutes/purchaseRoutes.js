const express = require("express");
const router = express.Router();
const { CreateEntry, ListEntries, Summary } = require("../managerControllers/purchaseController");

router.get("/create/:data", CreateEntry);
router.get("/list/:data", ListEntries);
router.get("/summary/:data", Summary);

module.exports = router;
