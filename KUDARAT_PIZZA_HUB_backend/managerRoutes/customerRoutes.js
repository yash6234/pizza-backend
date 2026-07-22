const express = require("express");
const router = express.Router();
const { CreateCustomer, EditCustomer, ListCustomers, GetCustomer } = require("../managerControllers/customerController");

router.get("/create/:data", CreateCustomer);
router.get("/edit/:data", EditCustomer);
router.get("/list/:data", ListCustomers);
router.get("/get/:data", GetCustomer);

module.exports = router;
