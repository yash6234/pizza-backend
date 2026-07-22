const express = require("express");
const router = express.Router();
const { ListLogs } = require("../adminControllers/auditLogController");

router.get("/list/:data", ListLogs);

module.exports = router;
