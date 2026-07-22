const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const Bill = require("../models/Bill");
const Reservation = require("../models/Reservation");
const InventoryItem = require("../models/InventoryItem");
const InventoryLog = require("../models/InventoryLog");
const Table = require("../models/Table");

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (date) => {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
};

const buildDashboard = async ({ from, to }) => {
  const dateFilter = { createdAt: { $gte: from, $lte: to } };

  const [
    paidBills, cancelledBills, openBills,
    reservations, lowStockItems, allItemsCount,
    tables, recentBills, recentReservations, recentInventoryLogs,
  ] = await Promise.all([
    Bill.find({ ...dateFilter, status: "paid", delete: false }).lean(),
    Bill.countDocuments({ ...dateFilter, status: "cancelled", delete: false }),
    Bill.countDocuments({ ...dateFilter, status: "open", delete: false }),
    Reservation.find({ createdAt: { $gte: from, $lte: to }, delete: false }).lean(),
    InventoryItem.find({ delete: false, active: true, $expr: { $lte: ["$current_stock", "$low_stock_threshold"] } }).select("name unit current_stock low_stock_threshold").lean(),
    InventoryItem.countDocuments({ delete: false, active: true }),
    Table.find({ delete: false, active: true }).select("status").lean(),
    Bill.find({ delete: false }).sort({ createdAt: -1 }).limit(10).select("bill_number status total_amount createdAt").lean(),
    Reservation.find({ delete: false }).sort({ createdAt: -1 }).limit(10).select("customer_name reservation_date reservation_time status createdAt").lean(),
    InventoryLog.find({ delete: false }).sort({ createdAt: -1 }).limit(10).populate("item_id", "name unit").lean(),
  ]);

  const totalSales = paidBills.reduce((sum, b) => sum + b.total_amount, 0);
  const totalTax = paidBills.reduce((sum, b) => sum + b.tax_amount, 0);
  const totalDiscount = paidBills.reduce((sum, b) => sum + b.discount_amount, 0);

  const tableStatusCounts = tables.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, { available: 0, occupied: 0, reserved: 0 });

  const reservationStatusCounts = reservations.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, { confirmed: 0, seated: 0, cancelled: 0, completed: 0 });

  return {
    range: { from, to },
    sales_summary: {
      total_sales: Math.round(totalSales * 100) / 100,
      total_tax: Math.round(totalTax * 100) / 100,
      total_discount: Math.round(totalDiscount * 100) / 100,
      paid_bill_count: paidBills.length,
    },
    bill_summary: {
      paid: paidBills.length,
      cancelled: cancelledBills,
      open: openBills,
      total: paidBills.length + cancelledBills + openBills,
    },
    inventory_summary: {
      total_items: allItemsCount,
      low_stock_count: lowStockItems.length,
    },
    low_stock_summary: lowStockItems,
    reservation_summary: {
      total: reservations.length,
      by_status: reservationStatusCounts,
    },
    table_summary: tableStatusCounts,
    recent_activities: {
      bills: recentBills,
      reservations: recentReservations,
      inventory_logs: recentInventoryLogs,
    },
  };
};

const GetSummary = async (req, res) => {
  try {
    logger.info("Get Dashboard Summary request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const now = new Date();
    const dashboard = await buildDashboard({ from: startOfDay(now), to: endOfDay(now) });

    return res.status(200).json({ message: "Dashboard summary fetched successfully", data: encryptData(dashboard) });
  } catch (error) {
    logger.error(`GetSummary error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const GetDateRangeSummary = async (req, res) => {
  try {
    logger.info("Get Dashboard Date-Range Summary request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    if (!payload.from_date || !payload.to_date) {
      return res.status(400).json({ message: "from_date and to_date are required" });
    }

    const from = startOfDay(payload.from_date);
    const to = endOfDay(payload.to_date);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return res.status(400).json({ message: "Invalid date range" });
    }

    const dashboard = await buildDashboard({ from, to });
    return res.status(200).json({ message: "Dashboard date-range summary fetched successfully", data: encryptData(dashboard) });
  } catch (error) {
    logger.error(`GetDateRangeSummary error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { GetSummary, GetDateRangeSummary };
