const express = require("express");
const router = express.Router();
const { CreateExpense, ListExpenses, Summary } = require("../managerControllers/expenseController");

router.get("/create/:data", CreateExpense);
router.get("/list/:data", ListExpenses);
router.get("/summary/:data", Summary);

module.exports = router;
