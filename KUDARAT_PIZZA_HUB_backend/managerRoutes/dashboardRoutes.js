const express = require("express");
const router = express.Router();
const { GetSummary, GetDateRangeSummary } = require("../managerControllers/dashboardController");

router.get("/summary/:data", GetSummary);
router.get("/date-range/:data", GetDateRangeSummary);

module.exports = router;
