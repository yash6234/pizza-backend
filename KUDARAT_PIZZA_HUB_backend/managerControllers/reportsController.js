const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const { normalizeFormat, CONTENT_TYPES, renderReport, buildFilename } = require("../utils/reportExport");
const Bill = require("../models/Bill");
const InventoryItem = require("../models/InventoryItem");
const PurchaseEntry = require("../models/PurchaseEntry");
const Reservation = require("../models/Reservation");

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

// Manager gets an operational subset of the Admin reports (§3.5) - no P&L/customer-spend/full revenue breakdowns.
const withReport = (specKey, handler) => async (req, res) => {
  try {
    const result = await validateManagerRequest(req, res);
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

const SalesReport = withReport("manager_sales", async ({ from, to }) => {
  const bills = await Bill.find({ createdAt: { $gte: from, $lte: to }, status: "paid", delete: false }).lean();
  return {
    total_sales: round2(bills.reduce((s, b) => s + b.total_amount, 0)),
    bill_count: bills.length,
  };
});

const BillingReport = withReport("manager_billing", async ({ from, to }) => {
  const bills = await Bill.find({ createdAt: { $gte: from, $lte: to }, delete: false })
    .populate("table_id", "floor table_number").sort({ createdAt: -1 }).lean();
  return { count: bills.length, bills };
});

const InventoryReport = withReport("manager_inventory", async () => {
  const items = await InventoryItem.find({ delete: false, active: true }).populate("category_id", "name").lean();
  return { total_items: items.length, items };
});

const PurchaseReport = withReport("manager_purchase", async ({ from, to }) => {
  const entries = await PurchaseEntry.find({ purchase_date: { $gte: from, $lte: to }, delete: false }).populate("item_id", "name unit").lean();
  return { total_amount: round2(entries.reduce((s, e) => s + e.total_amount, 0)), count: entries.length, entries };
});

const ReservationReport = withReport("manager_reservation", async ({ from, to }) => {
  const reservations = await Reservation.find({ createdAt: { $gte: from, $lte: to }, delete: false }).populate("table_id", "floor table_number").lean();
  const byStatus = reservations.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
  return { total: reservations.length, by_status: byStatus, reservations };
});

module.exports = { SalesReport, BillingReport, InventoryReport, PurchaseReport, ReservationReport };
