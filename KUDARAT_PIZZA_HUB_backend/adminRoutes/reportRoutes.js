const express = require("express");
const router = express.Router();
const {
  SalesReport, BillingReport, InventoryReport, PurchaseReport, ExpenseReport,
  ReservationReport, CustomerReport, RevenueReport, ProfitLossReport, DateWiseSummary,
} = require("../adminControllers/reportsController");

router.get("/sales/:data", SalesReport);
router.get("/billing/:data", BillingReport);
router.get("/inventory/:data", InventoryReport);
router.get("/purchase/:data", PurchaseReport);
router.get("/expense/:data", ExpenseReport);
router.get("/reservation/:data", ReservationReport);
router.get("/customer/:data", CustomerReport);
router.get("/revenue/:data", RevenueReport);
router.get("/profit-loss/:data", ProfitLossReport);
router.get("/date-wise/:data", DateWiseSummary);

module.exports = router;
