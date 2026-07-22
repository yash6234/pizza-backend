const express = require("express");
const router = express.Router();
const { ListTables, AssignTable, ClearTable, ReserveTable } = require("../managerControllers/tableController");

router.get("/list/:data", ListTables);
router.get("/assign/:data", AssignTable);
router.get("/clear/:data", ClearTable);
router.get("/reserve/:data", ReserveTable);

module.exports = router;
