const express = require("express");
const router = express.Router();
const { StockIn, StockOut, RecordConsumption, AdjustStock, ListLogs, LowStockAlerts } = require("../managerControllers/inventoryController");

router.get("/stock-in/:data", StockIn);
router.get("/stock-out/:data", StockOut);
router.get("/consumption/:data", RecordConsumption);
router.get("/adjust/:data", AdjustStock);
router.get("/logs/:data", ListLogs);
router.get("/low-stock/:data", LowStockAlerts);

module.exports = router;
