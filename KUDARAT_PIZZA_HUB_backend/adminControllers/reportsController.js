const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const { normalizeFormat, CONTENT_TYPES, renderReport, buildFilename } = require("../utils/reportExport");
const Bill = require("../models/Bill");
const InventoryItem = require("../models/InventoryItem");
const PurchaseEntry = require("../models/PurchaseEntry");
const Expense = require("../models/Expense");
const Reservation = require("../models/Reservation");
const Customer = require("../models/Customer");

const startOfDay = (date) => { const d = new Date(date); d.setHours(0, 0, 0, 0); return d; };
const endOfDay = (date) => { const d = new Date(date); d.setHours(23, 59, 59, 999); return d; };

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const getRange = (payload) => {
  if (!payload.from_date || !payload.to_date) return null;
  const from = startOfDay(payload.from_date);
  const to = endOfDay(payload.to_date);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return { from, to };
};

const withReport = (specKey, handler) => async (req, res) => {
  try {
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const range = getRange(payload);
    if (!range) return res.status(400).json({ message: "from_date and to_date are required" });

    const format = normalizeFormat(payload.format);
    if (!format) return res.status(400).json({ message: "format must be json, pdf, or xlsx" });

    const data = await handler(range, payload);

    if (format === "json") {
      return res.status(200).json({ message: "Report generated successfully", data: encryptData(data) });
    }

    const buffer = await renderReport({ specKey, format, data, range });
    res.setHeader("Content-Type", CONTENT_TYPES[format]);
    res.setHeader("Content-Disposition", `attachment; filename="${buildFilename({ specKey, format, range })}"`);
    return res.status(200).send(buffer);
  } catch (error) {
    logger.error(`Report error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const SalesReport = withReport("admin_sales", async ({ from, to }) => {
  const bills = await Bill.find({ createdAt: { $gte: from, $lte: to }, status: "paid", delete: false }).lean();
  return {
    total_sales: round2(bills.reduce((s, b) => s + b.total_amount, 0)),
    bill_count: bills.length,
    bills: bills.map((b) => ({ bill_number: b.bill_number, total_amount: b.total_amount, createdAt: b.createdAt })),
  };
});

const BillingReport = withReport("admin_billing", async ({ from, to }) => {
  const bills = await Bill.find({ createdAt: { $gte: from, $lte: to }, delete: false })
    .populate("table_id", "floor table_number").sort({ createdAt: -1 }).lean();
  return { count: bills.length, bills };
});

const InventoryReport = withReport("admin_inventory", async () => {
  const items = await InventoryItem.find({ delete: false, active: true }).populate("category_id", "name").lean();
  const valuation = items.map((i) => ({ ...i, stock_value: round2(i.current_stock * i.purchase_price) }));
  return {
    total_items: items.length,
    total_stock_value: round2(valuation.reduce((s, i) => s + i.stock_value, 0)),
    items: valuation,
  };
});

const PurchaseReport = withReport("admin_purchase", async ({ from, to }) => {
  const entries = await PurchaseEntry.find({ purchase_date: { $gte: from, $lte: to }, delete: false }).populate("item_id", "name unit").lean();
  return {
    total_amount: round2(entries.reduce((s, e) => s + e.total_amount, 0)),
    count: entries.length,
    entries,
  };
});

const ExpenseReport = withReport("admin_expense", async ({ from, to }) => {
  const expenses = await Expense.find({ expense_date: { $gte: from, $lte: to }, delete: false }).populate("category_id", "name").lean();
  return {
    total_amount: round2(expenses.reduce((s, e) => s + e.amount, 0)),
    count: expenses.length,
    expenses,
  };
});

const ReservationReport = withReport("admin_reservation", async ({ from, to }) => {
  const reservations = await Reservation.find({ createdAt: { $gte: from, $lte: to }, delete: false }).populate("table_id", "floor table_number").lean();
  const byStatus = reservations.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
  return { total: reservations.length, by_status: byStatus, reservations };
});

const CustomerReport = withReport("admin_customer", async ({ from, to }) => {
  const bills = await Bill.find({ createdAt: { $gte: from, $lte: to }, status: "paid", delete: false, customer_id: { $ne: null } }).lean();
  const customerIds = [...new Set(bills.map((b) => String(b.customer_id)))];
  const customers = await Customer.find({ _id: { $in: customerIds } }).lean();

  const spendByCustomer = bills.reduce((acc, b) => {
    const key = String(b.customer_id);
    acc[key] = (acc[key] || 0) + b.total_amount;
    return acc;
  }, {});

  return {
    active_customers: customers.length,
    customers: customers.map((c) => ({ ...c, total_spent: round2(spendByCustomer[String(c._id)] || 0) })),
  };
});

const RevenueReport = withReport("admin_revenue", async ({ from, to }) => {
  const bills = await Bill.find({ createdAt: { $gte: from, $lte: to }, status: "paid", delete: false }).lean();
  const gross = bills.reduce((s, b) => s + b.total_amount, 0);
  const tax = bills.reduce((s, b) => s + b.tax_amount, 0);
  const discount = bills.reduce((s, b) => s + b.discount_amount, 0);
  return {
    gross_revenue: round2(gross),
    net_revenue: round2(gross - tax),
    total_tax_collected: round2(tax),
    total_discount_given: round2(discount),
  };
});

const ProfitLossReport = withReport("admin_profit_loss", async ({ from, to }) => {
  const [bills, purchases, expenses] = await Promise.all([
    Bill.find({ createdAt: { $gte: from, $lte: to }, status: "paid", delete: false }).lean(),
    PurchaseEntry.find({ purchase_date: { $gte: from, $lte: to }, delete: false }).lean(),
    Expense.find({ expense_date: { $gte: from, $lte: to }, delete: false }).lean(),
  ]);

  const revenue = round2(bills.reduce((s, b) => s + b.total_amount, 0));
  const purchaseCost = round2(purchases.reduce((s, p) => s + p.total_amount, 0));
  const expenseCost = round2(expenses.reduce((s, e) => s + e.amount, 0));
  const profit = round2(revenue - purchaseCost - expenseCost);

  return { revenue, purchase_cost: purchaseCost, expense_cost: expenseCost, profit_or_loss: profit };
});

const DateWiseSummary = withReport("admin_date_wise", async ({ from, to }) => {
  const bills = await Bill.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to }, status: "paid", delete: false } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, total_sales: { $sum: "$total_amount" }, bill_count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return { daily: bills.map((b) => ({ date: b._id, total_sales: round2(b.total_sales), bill_count: b.bill_count })) };
});

module.exports = {
  SalesReport, BillingReport, InventoryReport, PurchaseReport, ExpenseReport,
  ReservationReport, CustomerReport, RevenueReport, ProfitLossReport, DateWiseSummary,
};
