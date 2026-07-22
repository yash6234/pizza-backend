const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const Bill = require("../models/Bill");
const Payment = require("../models/Payment");
const MenuItem = require("../models/MenuItem");
const Table = require("../models/Table");
const TaxConfig = require("../models/TaxConfig");
const PaymentMethod = require("../models/PaymentMethod");

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const recalculate = (bill) => {
  const subtotal = bill.items.reduce((sum, item) => sum + item.amount, 0);
  const discountAmount = bill.discount_type === "percentage"
    ? (subtotal * (bill.discount_value || 0)) / 100
    : (bill.discount_value || 0);
  const taxable = Math.max(subtotal - discountAmount, 0);
  const taxAmount = (taxable * (bill.tax_percentage || 0)) / 100;

  bill.subtotal = round2(subtotal);
  bill.discount_amount = round2(discountAmount);
  bill.tax_amount = round2(taxAmount);
  bill.total_amount = round2(taxable + taxAmount);
};

const generateBillNumber = async () => {
  const dateKey = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const countToday = await Bill.countDocuments({ bill_number: new RegExp(`^BILL-${dateKey}-`) });
  return `BILL-${dateKey}-${String(countToday + 1).padStart(4, "0")}`;
};

const findOpenBill = async (billId) => {
  return Bill.findOne({ _id: billId, delete: false, status: "open" });
};

const CreateBill = async (req, res) => {
  try {
    logger.info("Create Bill request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const orderType = ["dine_in", "takeaway", "delivery"].includes(payload.order_type) ? payload.order_type : "dine_in";

    let table = null;
    if (orderType === "dine_in") {
      if (!payload.table_id) return res.status(400).json({ message: "table_id is required for dine_in orders" });
      table = await Table.findOne({ _id: payload.table_id, delete: false, active: true });
      if (!table) return res.status(404).json({ message: "Table not found" });
      if (table.status === "occupied") return res.status(409).json({ message: "Table is already occupied" });
    }

    const bill = new Bill({
      bill_number: await generateBillNumber(),
      table_id: table?._id,
      customer_id: payload.customer_id || undefined,
      order_type: orderType,
      created_by: result.user._id,
    });
    await bill.save();

    if (table) {
      table.status = "occupied";
      await table.save();
    }

    logger.info(`AUDIT_EVENT: Bill Created - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Bill created successfully", data: encryptData(bill) });
  } catch (error) {
    logger.error(`CreateBill error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const AddItem = async (req, res) => {
  try {
    logger.info("Add Bill Item request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    const menuItem = await MenuItem.findOne({ _id: payload.menu_item_id, delete: false, is_available: true });
    if (!menuItem) return res.status(404).json({ message: "Menu item not found or unavailable" });

    let price = menuItem.price;
    let variantName;
    if (payload.variant_name) {
      const variant = menuItem.variants.find((v) => v.name === payload.variant_name);
      if (!variant) return res.status(400).json({ message: "Invalid variant" });
      price = variant.price;
      variantName = variant.name;
    }

    const quantity = Number(payload.quantity) || 1;
    bill.items.push({
      menu_item_id: menuItem._id,
      name: menuItem.name,
      variant_name: variantName,
      price,
      quantity,
      amount: round2(price * quantity),
      notes: payload.notes ? String(payload.notes).trim() : undefined,
    });

    recalculate(bill);
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Item Added - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Item added to bill", data: encryptData(bill) });
  } catch (error) {
    logger.error(`AddItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const UpdateItem = async (req, res) => {
  try {
    logger.info("Update Bill Item request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    const item = bill.items.id(payload.bill_item_id);
    if (!item) return res.status(404).json({ message: "Bill item not found" });

    if (payload.quantity !== undefined) {
      const quantity = Number(payload.quantity);
      if (Number.isNaN(quantity) || quantity < 1) return res.status(400).json({ message: "Invalid quantity" });
      item.quantity = quantity;
      item.amount = round2(item.price * quantity);
    }
    if (payload.notes !== undefined) item.notes = String(payload.notes).trim();

    recalculate(bill);
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Item Updated - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Bill item updated", data: encryptData(bill) });
  } catch (error) {
    logger.error(`UpdateItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveItem = async (req, res) => {
  try {
    logger.info("Remove Bill Item request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    const item = bill.items.id(payload.bill_item_id);
    if (!item) return res.status(404).json({ message: "Bill item not found" });
    item.deleteOne();

    recalculate(bill);
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Item Removed - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Bill item removed", data: encryptData(bill) });
  } catch (error) {
    logger.error(`RemoveItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ApplyDiscount = async (req, res) => {
  try {
    logger.info("Apply Bill Discount request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    if (!["flat", "percentage"].includes(payload.discount_type)) {
      return res.status(400).json({ message: "discount_type must be flat or percentage" });
    }
    const discountValue = Number(payload.discount_value);
    if (Number.isNaN(discountValue) || discountValue < 0) return res.status(400).json({ message: "Invalid discount_value" });

    bill.discount_type = payload.discount_type;
    bill.discount_value = discountValue;

    recalculate(bill);
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Discount Applied - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Discount applied", data: encryptData(bill) });
  } catch (error) {
    logger.error(`ApplyDiscount error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ApplyTax = async (req, res) => {
  try {
    logger.info("Apply Bill Tax request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    const taxConfig = await TaxConfig.findOne({ _id: payload.tax_config_id, delete: false, active: true });
    if (!taxConfig) return res.status(404).json({ message: "Tax config not found" });

    bill.tax_config_id = taxConfig._id;
    bill.tax_percentage = taxConfig.percentage;

    recalculate(bill);
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Tax Applied - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Tax applied", data: encryptData(bill) });
  } catch (error) {
    logger.error(`ApplyTax error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const AddNote = async (req, res) => {
  try {
    logger.info("Add Bill Note request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    bill.notes = payload.notes ? String(payload.notes).trim() : "";
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Note Added - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Bill note updated", data: encryptData(bill) });
  } catch (error) {
    logger.error(`AddNote error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RecordPayment = async (req, res) => {
  try {
    logger.info("Record Bill Payment request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await findOpenBill(payload.bill_id);
    if (!bill) return res.status(404).json({ message: "Open bill not found" });

    const amount = Number(payload.amount);
    if (Number.isNaN(amount) || amount <= 0) return res.status(400).json({ message: "Invalid payment amount" });

    const paymentMethod = await PaymentMethod.findOne({ _id: payload.payment_method_id, delete: false, active: true });
    if (!paymentMethod) return res.status(404).json({ message: "Payment method not found" });

    const payment = new Payment({
      bill_id: bill._id,
      payment_method_id: paymentMethod._id,
      amount,
      received_by: result.user._id,
    });
    await payment.save();

    bill.paid_amount = round2(bill.paid_amount + amount);
    if (bill.paid_amount >= bill.total_amount) {
      bill.status = "paid";
      if (bill.table_id) {
        const table = await Table.findById(bill.table_id);
        if (table && table.status === "occupied") {
          table.status = "available";
          await table.save();
        }
      }
    }
    await bill.save();

    logger.info(`AUDIT_EVENT: Bill Updated - Payment Recorded - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Payment recorded successfully", data: encryptData(bill) });
  } catch (error) {
    logger.error(`RecordPayment error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const CancelBill = async (req, res) => {
  try {
    logger.info("Cancel Bill request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await Bill.findOne({ _id: payload.bill_id, delete: false, status: { $ne: "cancelled" } });
    if (!bill) return res.status(404).json({ message: "Bill not found" });
    if (bill.status === "paid") return res.status(400).json({ message: "Cannot cancel a paid bill" });

    bill.status = "cancelled";
    bill.cancel_reason = payload.reason ? String(payload.reason).trim() : "";
    await bill.save();

    if (bill.table_id) {
      const table = await Table.findById(bill.table_id);
      if (table && table.status === "occupied") {
        table.status = "available";
        await table.save();
      }
    }

    logger.info(`AUDIT_EVENT: Bill Deleted - Cancelled - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Bill cancelled successfully" });
  } catch (error) {
    logger.error(`CancelBill error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const GetBill = async (req, res) => {
  try {
    logger.info("Get Bill request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await Bill.findOne({ _id: payload.bill_id, delete: false }).populate("table_id", "floor table_number").lean();
    if (!bill) return res.status(404).json({ message: "Bill not found" });

    const payments = await Payment.find({ bill_id: bill._id, delete: false }).populate("payment_method_id", "name").lean();
    return res.status(200).json({ message: "Bill fetched successfully", data: encryptData(bill), data1: encryptData(payments) });
  } catch (error) {
    logger.error(`GetBill error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListBills = async (req, res) => {
  try {
    logger.info("List Bills request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.status) filter.status = payload.status;
    if (payload.from_date || payload.to_date) {
      filter.createdAt = {};
      if (payload.from_date) filter.createdAt.$gte = new Date(payload.from_date);
      if (payload.to_date) filter.createdAt.$lte = new Date(payload.to_date);
    }

    const bills = await Bill.find(filter).populate("table_id", "floor table_number").sort({ createdAt: -1 }).lean();
    return res.status(200).json({ message: "Bills fetched successfully", data: encryptData(bills) });
  } catch (error) {
    logger.error(`ListBills error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListPaymentMethods = async (req, res) => {
  try {
    logger.info("List Payment Methods request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const methods = await PaymentMethod.find({ delete: false, active: true }).lean();
    return res.status(200).json({ message: "Payment methods fetched successfully", data: encryptData(methods) });
  } catch (error) {
    logger.error(`ListPaymentMethods error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListTaxConfigs = async (req, res) => {
  try {
    logger.info("List Tax Configs request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const configs = await TaxConfig.find({ delete: false, active: true }).lean();
    return res.status(200).json({ message: "Tax configs fetched successfully", data: encryptData(configs) });
  } catch (error) {
    logger.error(`ListTaxConfigs error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  CreateBill, AddItem, UpdateItem, RemoveItem,
  ApplyDiscount, ApplyTax, AddNote,
  RecordPayment, CancelBill, GetBill, ListBills,
  ListPaymentMethods, ListTaxConfigs,
};
