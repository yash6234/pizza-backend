const express = require("express");
const router = express.Router();
const { CreateExpense, ListExpenses, Summary, ListExpenseCategories } = require("../managerControllers/expenseController");

router.get("/create/:data", CreateExpense);
router.get("/list/:data", ListExpenses);
router.get("/summary/:data", Summary);
router.get("/categories/:data", ListExpenseCategories);

module.exports = router;
