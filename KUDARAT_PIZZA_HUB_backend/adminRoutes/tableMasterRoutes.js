const express = require("express");
const router = express.Router();
const { AddTable, EditTable, RemoveTable, ListTables } = require("../adminControllers/tableMasterController");

router.get("/add/:data", AddTable);
router.get("/edit/:data", EditTable);
router.get("/remove/:data", RemoveTable);
router.get("/list/:data", ListTables);

module.exports = router;
