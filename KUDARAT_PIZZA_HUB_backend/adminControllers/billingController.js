const Bill = require("../models/Bill");
const Payment = require("../models/Payment");
const Table = require("../models/Table");
const Reservation = require("../models/Reservation");
const MenuItem = require("../models/MenuItem");
const InventoryItem = require("../models/InventoryItem");
const InventoryCategory = require("../models/InventoryCategory");
const InventoryLog = require("../models/InventoryLog");
const Expense = require("../models/Expense");
const PurchaseEntry = require("../models/PurchaseEntry");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { startOfDay, endOfDay, toDateStr } = require("../utils/dateHelpers");

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const activeNotDeleted = { active: true, delete: false };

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

const billingData = async (req, res) => {
  try {
    logger.info("Admin Billing Overview API Called");

    const result = await validateAdminRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    const { from_date, to_date } = result.data || {};

    const to = to_date ? endOfDay(to_date) : endOfDay(new Date());
    const from = from_date
      ? startOfDay(from_date)
      : startOfDay(new Date(to.getTime() - 6 * 24 * 60 * 60 * 1000));

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid date range" });
    }

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    const [
      billSummary,
      paymentSummary,
      tables,
      reservations,
      inventory,
      financeContext,
      alerts,
      recentOpenBills,
    ] = await Promise.all([
      billSummaryAnalytics(from, to, todayStart, todayEnd),
      paymentSummaryAnalytics(from, to),
      tableBillingAnalytics(),
      reservationPendingAnalytics(todayStart, todayEnd),
      inventoryBillingAnalytics(),
      financeContextAnalytics(from, to),
      billingAlerts(todayStart, todayEnd),
      recentOpenBillsFeed(),
    ]);

    return res.status(200).json({
      success: true,
      message: "Billing Data Fetched Successfully",
      data: encryptData({
        range: { from, to },
        bill_summary: billSummary,
        payment_summary: paymentSummary,
        tables,
        reservations,
        inventory,
        finance_context: financeContext,
        alerts,
        recent_open_bills: recentOpenBills,
      }),
    });
  } catch (err) {
    logger.error(`Admin Billing Overview Error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

const inventoryData = async (req, res) => {
  try {
    logger.info("Admin Inventory Overview API Called");

    const result = await validateAdminRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    const { from_date, to_date } = result.data || {};

    const to = to_date ? endOfDay(to_date) : endOfDay(new Date());
    const from = from_date
      ? startOfDay(from_date)
      : startOfDay(new Date(to.getTime() - 6 * 24 * 60 * 60 * 1000));

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid date range" });
    }

    const [
      inventorySummary,
      stockStatus,
      categoryBreakdown,
      movementSummary,
      purchaseSummary,
      alerts,
      recentMovements,
      topItemsByValue,
    ] = await Promise.all([
      inventorySummaryAnalytics(),
      stockStatusAnalytics(),
      categoryBreakdownAnalytics(),
      movementSummaryAnalytics(from, to),
      purchaseSummaryAnalytics(from, to),
      inventoryDetailAlerts(),
      recentMovementsFeed(from, to),
      topItemsByValueFeed(),
    ]);

    return res.status(200).json({
      success: true,
      message: "Inventory Data Fetched Successfully",
      data: encryptData({
        range: { from, to },
        inventory_summary: inventorySummary,
        stock_status: stockStatus,
        category_breakdown: categoryBreakdown,
        movement_summary: movementSummary,
        purchase_summary: purchaseSummary,
        alerts,
        recent_movements: recentMovements,
        top_items_by_value: topItemsByValue,
      }),
    });
  } catch (err) {
    logger.error(`Admin Inventory Overview Error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

const GetBill = async (req, res) => {
  try {
    logger.info("Get Bill request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const bill = await Bill.findOne({ _id: payload.bill_id, delete: false })
      .populate("table_id", "floor table_number")
      .lean();
    if (!bill) return res.status(404).json({ message: "Bill not found" });

    const payments = await Payment.find({ bill_id: bill._id, delete: false })
      .populate("payment_method_id", "name")
      .lean();

    return res.status(200).json({
      message: "Bill fetched successfully",
      data: encryptData(bill),
      data1: encryptData(payments),
    });
  } catch (error) {
    logger.error(`Admin GetBill error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListBills = async (req, res) => {
  try {
    logger.info("List Bills request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.status) filter.status = payload.status;
    if (payload.from_date || payload.to_date) {
      filter.createdAt = {};
      if (payload.from_date) filter.createdAt.$gte = new Date(payload.from_date);
      if (payload.to_date) filter.createdAt.$lte = endOfDay(payload.to_date);
    }

    const bills = await Bill.find(filter)
      .populate("table_id", "floor table_number")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ message: "Bills fetched successfully", data: encryptData(bills) });
  } catch (error) {
    logger.error(`Admin ListBills error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const CreateBill = async (req, res) => {
  try {
    logger.info("Create Bill request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const orderType = ["dine_in", "takeaway", "delivery"].includes(payload.order_type) ? payload.order_type : "dine_in";

    let table = null;
    let reservation = null;

    if (orderType === "dine_in") {
      if (!payload.table_id) return res.status(400).json({ message: "table_id is required for dine_in orders" });
      table = await Table.findOne({ _id: payload.table_id, delete: false, active: true });
      if (!table) return res.status(404).json({ message: "Table not found" });
      if (table.status === "occupied") return res.status(409).json({ message: "Table is already occupied" });

      const existingBill = await Bill.findOne({ table_id: table._id, status: "open", delete: false });
      if (existingBill) return res.status(409).json({ message: "Table already has an open bill" });
    }

    if (payload.reservation_id) {
      reservation = await Reservation.findOne({
        _id: payload.reservation_id,
        delete: false,
        status: "confirmed",
      });
      if (!reservation) return res.status(404).json({ message: "Confirmed reservation not found" });
      if (orderType === "dine_in" && String(reservation.table_id) !== String(payload.table_id)) {
        return res.status(400).json({ message: "Reservation does not belong to this table" });
      }
      if (reservation.bill_id) return res.status(409).json({ message: "Reservation already has an open bill" });
    }

    const bill = new Bill({
      bill_number: await generateBillNumber(),
      table_id: table?._id,
      reservation_id: reservation?._id,
      customer_id: payload.customer_id || undefined,
      order_type: orderType,
      created_by: result.user._id,
      created_by_role: "admin",
    });
    await bill.save();

    if (table) {
      table.status = "occupied";
      await table.save();
    }

    if (reservation) {
      reservation.status = "seated";
      reservation.bill_id = bill._id;
      await reservation.save();
    }

    logger.info(`AUDIT_EVENT: Bill Created - ${result.user.email} - ${bill._id}`);
    return res.status(200).json({ message: "Bill created successfully", data: encryptData(bill) });
  } catch (error) {
    logger.error(`Admin CreateBill error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const AddItem = async (req, res) => {
  try {
    logger.info("Add Bill Item request received from Admin");
    const result = await validateAdminRequest(req, res);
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
    logger.error(`Admin AddItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const UpdateItem = async (req, res) => {
  try {
    logger.info("Update Bill Item request received from Admin");
    const result = await validateAdminRequest(req, res);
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
    logger.error(`Admin UpdateItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const RemoveItem = async (req, res) => {
  try {
    logger.info("Remove Bill Item request received from Admin");
    const result = await validateAdminRequest(req, res);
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
    logger.error(`Admin RemoveItem error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  billingData, inventoryData, GetBill, ListBills,
  CreateBill, AddItem, UpdateItem, RemoveItem,
};

/* ============================ ANALYTICS ============================ */

async function billSummaryAnalytics(from, to, todayStart, todayEnd) {
  const dateFilter = { createdAt: { $gte: from, $lte: to } };

  const [openBills, paidAgg, cancelledCount, todaysPaidAgg] = await Promise.all([
    Bill.find({ ...dateFilter, status: "open", delete: false }).select("total_amount paid_amount").lean(),
    Bill.aggregate([
      { $match: { ...dateFilter, status: "paid", delete: false } },
      {
        $group: {
          _id: null,
          total_amount: { $sum: "$total_amount" },
          tax_amount: { $sum: "$tax_amount" },
          discount_amount: { $sum: "$discount_amount" },
          count: { $sum: 1 },
        },
      },
    ]),
    Bill.countDocuments({ ...dateFilter, status: "cancelled", delete: false }),
    Bill.aggregate([
      { $match: { createdAt: { $gte: todayStart, $lte: todayEnd }, status: "paid", delete: false } },
      { $group: { _id: null, total_amount: { $sum: "$total_amount" }, count: { $sum: 1 } } },
    ]),
  ]);

  const openTotal = openBills.reduce((sum, b) => sum + b.total_amount, 0);
  const pendingCollection = openBills.reduce(
    (sum, b) => sum + Math.max(b.total_amount - (b.paid_amount || 0), 0),
    0
  );
  const paid = paidAgg[0] || { total_amount: 0, tax_amount: 0, discount_amount: 0, count: 0 };
  const todaysPaid = todaysPaidAgg[0] || { total_amount: 0, count: 0 };

  return {
    open: {
      count: openBills.length,
      total_amount: round2(openTotal),
      pending_collection: round2(pendingCollection),
    },
    paid: {
      count: paid.count,
      total_amount: round2(paid.total_amount),
      tax_amount: round2(paid.tax_amount),
      discount_amount: round2(paid.discount_amount),
    },
    cancelled: { count: cancelledCount },
    todays_paid: {
      count: todaysPaid.count,
      total_amount: round2(todaysPaid.total_amount),
    },
  };
}

async function paymentSummaryAnalytics(from, to) {
  const [paymentAgg, partialPaymentCount] = await Promise.all([
    Payment.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: "$payment_method_id", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $lookup: { from: "paymentmethods", localField: "_id", foreignField: "_id", as: "method" } },
      { $unwind: { path: "$method", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          payment_method: { $ifNull: ["$method.name", "Unknown"] },
          total: 1,
          count: 1,
        },
      },
      { $sort: { total: -1 } },
    ]),
    Bill.countDocuments({ status: "open", delete: false, paid_amount: { $gt: 0 } }),
  ]);

  const collectedInRange = paymentAgg.reduce((sum, row) => sum + row.total, 0);

  return {
    collected_in_range: round2(collectedInRange),
    by_method: paymentAgg.map((row) => ({
      payment_method: row.payment_method,
      total: round2(row.total),
      count: row.count,
    })),
    partial_payment_count: partialPaymentCount,
  };
}

async function tableBillingAnalytics() {
  const [tables, openBills] = await Promise.all([
    Table.find({ delete: false, active: true }).select("floor table_number status").lean(),
    Bill.find({ status: "open", delete: false })
      .populate("table_id", "floor table_number status")
      .select("bill_number table_id total_amount paid_amount order_type")
      .lean(),
  ]);

  const byStatus = tables.reduce(
    (acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    },
    { available: 0, occupied: 0, reserved: 0 }
  );

  const occupiedTables = openBills
    .filter((b) => b.table_id && b.table_id.status === "occupied")
    .map((b) => ({
      floor: b.table_id.floor,
      table_number: b.table_id.table_number,
      bill_number: b.bill_number,
      total_amount: round2(b.total_amount),
      paid_amount: round2(b.paid_amount || 0),
      balance_due: round2(Math.max(b.total_amount - (b.paid_amount || 0), 0)),
      order_type: b.order_type,
    }));

  return {
    by_status: byStatus,
    occupied_tables: occupiedTables,
  };
}

async function reservationPendingAnalytics(todayStart, todayEnd) {
  const todayStr = toDateStr(new Date());
  const next7Str = toDateStr(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

  const [pendingTodayAgg, upcomingAgg, cancelledToday] = await Promise.all([
    Reservation.aggregate([
      {
        $match: {
          reservation_date: todayStr,
          status: { $in: ["confirmed", "seated"] },
          delete: false,
        },
      },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Reservation.aggregate([
      {
        $match: {
          reservation_date: { $gte: todayStr, $lte: next7Str },
          status: { $in: ["confirmed", "seated"] },
          delete: false,
        },
      },
      {
        $facet: {
          count: [{ $count: "total" }],
          list: [
            { $sort: { reservation_date: 1, reservation_time: 1 } },
            { $limit: 50 },
            {
              $project: {
                customer_name: 1,
                customer_mobile: 1,
                party_size: 1,
                table_id: 1,
                reservation_date: 1,
                reservation_time: 1,
                status: 1,
              },
            },
          ],
        },
      },
    ]),
    Reservation.countDocuments({
      createdAt: { $gte: todayStart, $lte: todayEnd },
      status: "cancelled",
      delete: false,
    }),
  ]);

  const pendingToday = pendingTodayAgg.reduce(
    (acc, r) => {
      acc[r._id] = r.count;
      return acc;
    },
    { confirmed: 0, seated: 0 }
  );

  return {
    pending_today: pendingToday,
    upcoming_next_7_days: {
      count: upcomingAgg[0]?.count?.[0]?.total || 0,
      list: upcomingAgg[0]?.list || [],
    },
    cancelled_today: cancelledToday,
  };
}

async function inventoryBillingAnalytics() {
  const [lowStockItems, valueAgg] = await Promise.all([
    InventoryItem.find({
      ...activeNotDeleted,
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    })
      .select("name unit current_stock low_stock_threshold")
      .lean(),
    InventoryItem.aggregate([
      { $match: activeNotDeleted },
      {
        $group: {
          _id: null,
          total_value: { $sum: { $multiply: ["$current_stock", "$purchase_price"] } },
        },
      },
    ]),
  ]);

  return {
    low_stock_count: lowStockItems.length,
    total_inventory_value: round2(valueAgg[0]?.total_value || 0),
    low_stock_list: lowStockItems,
  };
}

async function financeContextAnalytics(from, to) {
  const [paidSalesAgg, expenseAgg, purchaseAgg] = await Promise.all([
    Bill.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, status: "paid", delete: false } },
      { $group: { _id: null, total: { $sum: "$total_amount" } } },
    ]),
    Expense.aggregate([
      { $match: { expense_date: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    PurchaseEntry.aggregate([
      { $match: { purchase_date: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: null, total: { $sum: "$total_amount" } } },
    ]),
  ]);

  const paidSales = paidSalesAgg[0]?.total || 0;
  const expenseInRange = expenseAgg[0]?.total || 0;
  const purchaseCost = purchaseAgg[0]?.total || 0;

  return {
    expense_in_range: round2(expenseInRange),
    purchase_cost_in_range: round2(purchaseCost),
    net_collection_estimate: round2(paidSales - expenseInRange),
  };
}

async function billingAlerts(todayStart, todayEnd) {
  const todayStr = toDateStr(new Date());

  const [openBillsToday, lowStockCount, pendingReservationsToday] = await Promise.all([
    Bill.countDocuments({ createdAt: { $gte: todayStart, $lte: todayEnd }, status: "open", delete: false }),
    InventoryItem.countDocuments({
      ...activeNotDeleted,
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    }),
    Reservation.countDocuments({
      reservation_date: todayStr,
      status: { $in: ["confirmed", "seated"] },
      delete: false,
    }),
  ]);

  return {
    open_bills_today: openBillsToday,
    low_stock_items: lowStockCount,
    pending_reservations_today: pendingReservationsToday,
  };
}

async function recentOpenBillsFeed() {
  const openBills = await Bill.find({ status: "open", delete: false })
    .sort({ createdAt: -1 })
    .limit(20)
    .select("bill_number table_id total_amount paid_amount createdAt")
    .lean();

  return openBills.map((b) => ({
    bill_number: b.bill_number,
    table_id: b.table_id,
    total_amount: round2(b.total_amount),
    paid_amount: round2(b.paid_amount || 0),
    balance_due: round2(Math.max(b.total_amount - (b.paid_amount || 0), 0)),
    createdAt: b.createdAt,
  }));
}

const emptyMovementSummary = () => ({
  in: { count: 0, total_quantity: 0 },
  out: { count: 0, total_quantity: 0 },
  consumption: { count: 0, total_quantity: 0 },
  adjustment: { count: 0, total_quantity: 0 },
});

async function inventorySummaryAnalytics() {
  const [totalItems, totalCategories, valueAgg, outOfStockCount, lowStockCount] = await Promise.all([
    InventoryItem.countDocuments(activeNotDeleted),
    InventoryCategory.countDocuments(activeNotDeleted),
    InventoryItem.aggregate([
      { $match: activeNotDeleted },
      {
        $group: {
          _id: null,
          total_value: { $sum: { $multiply: ["$current_stock", "$purchase_price"] } },
        },
      },
    ]),
    InventoryItem.countDocuments({ ...activeNotDeleted, current_stock: { $lte: 0 } }),
    InventoryItem.countDocuments({
      ...activeNotDeleted,
      current_stock: { $gt: 0 },
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    }),
  ]);

  const healthyStockCount = Math.max(totalItems - outOfStockCount - lowStockCount, 0);

  return {
    total_items: totalItems,
    total_categories: totalCategories,
    total_inventory_value: round2(valueAgg[0]?.total_value || 0),
    low_stock_count: lowStockCount,
    out_of_stock_count: outOfStockCount,
    healthy_stock_count: healthyStockCount,
  };
}

async function stockStatusAnalytics() {
  const [outOfStock, lowStock, totalItems] = await Promise.all([
    InventoryItem.countDocuments({ ...activeNotDeleted, current_stock: { $lte: 0 } }),
    InventoryItem.countDocuments({
      ...activeNotDeleted,
      current_stock: { $gt: 0 },
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    }),
    InventoryItem.countDocuments(activeNotDeleted),
  ]);

  return {
    healthy: Math.max(totalItems - outOfStock - lowStock, 0),
    low_stock: lowStock,
    out_of_stock: outOfStock,
  };
}

async function categoryBreakdownAnalytics() {
  const rows = await InventoryItem.aggregate([
    { $match: activeNotDeleted },
    {
      $group: {
        _id: "$category_id",
        item_count: { $sum: 1 },
        total_stock_value: { $sum: { $multiply: ["$current_stock", "$purchase_price"] } },
        low_stock_count: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gt: ["$current_stock", 0] },
                  { $lte: ["$current_stock", "$low_stock_threshold"] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    { $lookup: { from: "inventorycategories", localField: "_id", foreignField: "_id", as: "category" } },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        category: { $ifNull: ["$category.name", "Uncategorized"] },
        item_count: 1,
        total_stock_value: 1,
        low_stock_count: 1,
      },
    },
    { $sort: { total_stock_value: -1 } },
  ]);

  return rows.map((row) => ({
    category: row.category,
    item_count: row.item_count,
    total_stock_value: round2(row.total_stock_value),
    low_stock_count: row.low_stock_count,
  }));
}

async function movementSummaryAnalytics(from, to) {
  const rows = await InventoryLog.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to }, delete: false } },
    {
      $group: {
        _id: "$type",
        count: { $sum: 1 },
        total_quantity: { $sum: { $abs: "$quantity" } },
      },
    },
  ]);

  const summary = emptyMovementSummary();
  rows.forEach((row) => {
    if (summary[row._id]) {
      summary[row._id] = { count: row.count, total_quantity: round2(row.total_quantity) };
    }
  });
  return summary;
}

async function purchaseSummaryAnalytics(from, to) {
  const [purchaseAgg, recentPurchases] = await Promise.all([
    PurchaseEntry.aggregate([
      { $match: { purchase_date: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: null, total_amount: { $sum: "$total_amount" }, entry_count: { $sum: 1 } } },
    ]),
    PurchaseEntry.find({ purchase_date: { $gte: from, $lte: to }, delete: false })
      .sort({ purchase_date: -1 })
      .limit(10)
      .select("supplier_name item_id quantity unit_price total_amount purchase_date")
      .populate("item_id", "name unit")
      .lean(),
  ]);

  const agg = purchaseAgg[0] || { total_amount: 0, entry_count: 0 };

  return {
    total_amount: round2(agg.total_amount),
    entry_count: agg.entry_count,
    recent_purchases: recentPurchases,
  };
}

async function inventoryDetailAlerts() {
  const [lowStockItems, outOfStockItems] = await Promise.all([
    InventoryItem.find({
      ...activeNotDeleted,
      current_stock: { $gt: 0 },
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    })
      .populate("category_id", "name")
      .select("name unit current_stock low_stock_threshold purchase_price category_id")
      .sort({ name: 1 })
      .lean(),
    InventoryItem.find({ ...activeNotDeleted, current_stock: { $lte: 0 } })
      .populate("category_id", "name")
      .select("name unit current_stock low_stock_threshold purchase_price category_id")
      .sort({ name: 1 })
      .lean(),
  ]);

  return {
    low_stock_items: lowStockItems,
    out_of_stock_items: outOfStockItems,
  };
}

async function recentMovementsFeed(from, to) {
  return InventoryLog.find({ createdAt: { $gte: from, $lte: to }, delete: false })
    .populate("item_id", "name unit")
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
}

async function topItemsByValueFeed() {
  const items = await InventoryItem.find(activeNotDeleted)
    .populate("category_id", "name")
    .select("name unit current_stock purchase_price category_id")
    .lean();

  return items
    .map((item) => ({
      name: item.name,
      unit: item.unit,
      category: item.category_id?.name || "Uncategorized",
      current_stock: item.current_stock,
      purchase_price: round2(item.purchase_price || 0),
      stock_value: round2(item.current_stock * (item.purchase_price || 0)),
    }))
    .sort((a, b) => b.stock_value - a.stock_value)
    .slice(0, 10);
}
