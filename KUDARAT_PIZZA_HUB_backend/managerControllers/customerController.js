const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const Customer = require("../models/Customer");
const Bill = require("../models/Bill");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const CreateCustomer = async (req, res) => {
  try {
    logger.info("Create Customer request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const name = toOptionalString(payload.name);
    const mobile = toOptionalString(payload.mobile);
    if (!name) return res.status(400).json({ message: "name is required" });
    if (!mobile) return res.status(400).json({ message: "mobile is required" });

    const existing = await Customer.findOne({ mobile, delete: false });
    if (existing) return res.status(409).json({ message: "Customer with this mobile number already exists" });

    const customer = new Customer({ name, mobile, email: toOptionalString(payload.email) });
    await customer.save();

    return res.status(200).json({ message: "Customer created successfully", data: encryptData(customer) });
  } catch (error) {
    logger.error(`CreateCustomer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const EditCustomer = async (req, res) => {
  try {
    logger.info("Edit Customer request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const customer = await Customer.findOne({ _id: payload.customer_id, delete: false });
    if (!customer) return res.status(404).json({ message: "Customer not found" });

    const name = toOptionalString(payload.name);
    const email = toOptionalString(payload.email);
    const mobile = toOptionalString(payload.mobile);

    if (name !== undefined) customer.name = name;
    if (email !== undefined) customer.email = email;
    if (mobile !== undefined && mobile !== customer.mobile) {
      const existing = await Customer.findOne({ mobile, _id: { $ne: customer._id } }).lean();
      if (existing) return res.status(409).json({ message: "Mobile number already exists" });
      customer.mobile = mobile;
    }

    await customer.save();
    return res.status(200).json({ message: "Customer updated successfully", data: encryptData(customer) });
  } catch (error) {
    logger.error(`EditCustomer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListCustomers = async (req, res) => {
  try {
    logger.info("List Customers request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.search) {
      const search = String(payload.search).trim();
      filter.$or = [
        { name: new RegExp(search, "i") },
        { mobile: new RegExp(search, "i") },
      ];
    }

    const customers = await Customer.find(filter).sort({ name: 1 }).lean();
    return res.status(200).json({ message: "Customers fetched successfully", data: encryptData(customers) });
  } catch (error) {
    logger.error(`ListCustomers error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const GetCustomer = async (req, res) => {
  try {
    logger.info("Get Customer request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const customer = await Customer.findOne({ _id: payload.customer_id, delete: false }).lean();
    if (!customer) return res.status(404).json({ message: "Customer not found" });

    const bills = await Bill.find({ customer_id: customer._id, delete: false }).sort({ createdAt: -1 }).lean();
    const paidBills = bills.filter((b) => b.status === "paid");
    const stats = {
      total_visits: paidBills.length,
      total_spent: Math.round(paidBills.reduce((sum, b) => sum + b.total_amount, 0) * 100) / 100,
      last_visit: paidBills[0]?.createdAt || null,
    };

    return res.status(200).json({
      message: "Customer fetched successfully",
      data: encryptData(customer),
      data1: encryptData(bills),
      data2: encryptData(stats),
    });
  } catch (error) {
    logger.error(`GetCustomer error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { CreateCustomer, EditCustomer, ListCustomers, GetCustomer };
