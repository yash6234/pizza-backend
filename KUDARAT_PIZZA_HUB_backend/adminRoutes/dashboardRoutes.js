const express = require("express");
const router = express.Router();
const { dashboardData } = require("../adminControllers/dashboardController");

// router.get("/summary/:data", GetSummary);
// router.get("/date-range/:data", GetDateRangeSummary);
// router.get("/charts/:data", GetCharts);

router.get("/dashboard-data/:data", dashboardData);

module.exports = router;
