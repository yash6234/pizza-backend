const express = require("express");
const router = express.Router();
const {
  AddPaymentMethod, EditPaymentMethod, RemovePaymentMethod, ListPaymentMethods,
  AddTaxConfig, EditTaxConfig, RemoveTaxConfig, ListTaxConfigs,
  AddExpenseCategory, EditExpenseCategory, RemoveExpenseCategory, ListExpenseCategories,
  AddIncomeCategory, EditIncomeCategory, RemoveIncomeCategory, ListIncomeCategories,
} = require("../adminControllers/accountsMasterController");

router.get("/payment-method/add/:data", AddPaymentMethod);
router.get("/payment-method/edit/:data", EditPaymentMethod);
router.get("/payment-method/remove/:data", RemovePaymentMethod);
router.get("/payment-method/list/:data", ListPaymentMethods);

router.get("/tax-config/add/:data", AddTaxConfig);
router.get("/tax-config/edit/:data", EditTaxConfig);
router.get("/tax-config/remove/:data", RemoveTaxConfig);
router.get("/tax-config/list/:data", ListTaxConfigs);

router.get("/expense-category/add/:data", AddExpenseCategory);
router.get("/expense-category/edit/:data", EditExpenseCategory);
router.get("/expense-category/remove/:data", RemoveExpenseCategory);
router.get("/expense-category/list/:data", ListExpenseCategories);

router.get("/income-category/add/:data", AddIncomeCategory);
router.get("/income-category/edit/:data", EditIncomeCategory);
router.get("/income-category/remove/:data", RemoveIncomeCategory);
router.get("/income-category/list/:data", ListIncomeCategories);

module.exports = router;
