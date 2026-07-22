const express = require("express");
const router = express.Router();
const { SalesReport, BillingReport, InventoryReport, PurchaseReport, ReservationReport } = require("../managerControllers/reportsController");

router.get("/sales/:data", SalesReport);
router.get("/billing/:data", BillingReport);
router.get("/inventory/:data", InventoryReport);
router.get("/purchase/:data", PurchaseReport);
router.get("/reservation/:data", ReservationReport);

module.exports = router;
