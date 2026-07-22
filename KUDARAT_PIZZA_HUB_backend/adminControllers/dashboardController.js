// const { encryptData } = require("../utils/enc_dec_admin");
// const { logger } = require("../utils/logger");
// const { validateAdminRequest } = require("../middlewares/adminValidation");
// const Bill = require("../models/Bill");
// const Reservation = require("../models/Reservation");
// const InventoryItem = require("../models/InventoryItem");
// const InventoryLog = require("../models/InventoryLog");
// const Table = require("../models/Table");
// const Customer = require("../models/Customer");
// const MenuItem = require("../models/MenuItem");
// const Manager = require("../models/Manager");

// const startOfDay = (date) => {
//   const d = new Date(date);
//   d.setHours(0, 0, 0, 0);
//   return d;
// };

// const endOfDay = (date) => {
//   const d = new Date(date);
//   d.setHours(23, 59, 59, 999);
//   return d;
// };

// const buildDashboard = async ({ from, to }) => {
//   const dateFilter = { createdAt: { $gte: from, $lte: to } };

//   const [
//     paidBills, cancelledBills, openBills,
//     reservations, lowStockItems, allItemsCount,
//     tables, customersCount, menuItemsCount, managersCount,
//     recentBills, recentReservations, recentInventoryLogs,
//   ] = await Promise.all([
//     Bill.find({ ...dateFilter, status: "paid", delete: false }).lean(),
//     Bill.countDocuments({ ...dateFilter, status: "cancelled", delete: false }),
//     Bill.countDocuments({ ...dateFilter, status: "open", delete: false }),
//     Reservation.find({ createdAt: { $gte: from, $lte: to }, delete: false }).lean(),
//     InventoryItem.find({ delete: false, active: true, $expr: { $lte: ["$current_stock", "$low_stock_threshold"] } }).select("name unit current_stock low_stock_threshold").lean(),
//     InventoryItem.countDocuments({ delete: false, active: true }),
//     Table.find({ delete: false, active: true }).select("status").lean(),
//     Customer.countDocuments({ delete: false }),
//     MenuItem.countDocuments({ delete: false, active: true }),
//     Manager.countDocuments({ delete: false, active: true }),
//     Bill.find({ delete: false }).sort({ createdAt: -1 }).limit(10).select("bill_number status total_amount createdAt").lean(),
//     Reservation.find({ delete: false }).sort({ createdAt: -1 }).limit(10).select("customer_name reservation_date reservation_time status createdAt").lean(),
//     InventoryLog.find({ delete: false }).sort({ createdAt: -1 }).limit(10).populate("item_id", "name unit").lean(),
//   ]);

//   const totalSales = paidBills.reduce((sum, b) => sum + b.total_amount, 0);
//   const totalTax = paidBills.reduce((sum, b) => sum + b.tax_amount, 0);
//   const totalDiscount = paidBills.reduce((sum, b) => sum + b.discount_amount, 0);

//   const tableStatusCounts = tables.reduce((acc, t) => {
//     acc[t.status] = (acc[t.status] || 0) + 1;
//     return acc;
//   }, { available: 0, occupied: 0, reserved: 0 });

//   const reservationStatusCounts = reservations.reduce((acc, r) => {
//     acc[r.status] = (acc[r.status] || 0) + 1;
//     return acc;
//   }, { confirmed: 0, seated: 0, cancelled: 0, completed: 0 });

//   return {
//     range: { from, to },
//     sales_summary: {
//       total_sales: Math.round(totalSales * 100) / 100,
//       total_tax: Math.round(totalTax * 100) / 100,
//       total_discount: Math.round(totalDiscount * 100) / 100,
//       paid_bill_count: paidBills.length,
//     },
//     revenue_summary: {
//       gross_revenue: Math.round(totalSales * 100) / 100,
//       net_revenue: Math.round((totalSales - totalTax) * 100) / 100,
//     },
//     bill_summary: {
//       paid: paidBills.length,
//       cancelled: cancelledBills,
//       open: openBills,
//       total: paidBills.length + cancelledBills + openBills,
//     },
//     inventory_summary: {
//       total_items: allItemsCount,
//       low_stock_count: lowStockItems.length,
//     },
//     low_stock_summary: lowStockItems,
//     reservation_summary: {
//       total: reservations.length,
//       by_status: reservationStatusCounts,
//     },
//     table_summary: tableStatusCounts,
//     business_statistics: {
//       total_customers: customersCount,
//       total_menu_items: menuItemsCount,
//       total_managers: managersCount,
//     },
//     recent_activities: {
//       bills: recentBills,
//       reservations: recentReservations,
//       inventory_logs: recentInventoryLogs,
//     },
//   };
// };

// const GetSummary = async (req, res) => {
//   try {
//     logger.info("Get Dashboard Summary request received from Admin");
//     const result = await validateAdminRequest(req, res);
//     if (result.error) return res.status(result.status).json({ message: result.message });

//     const now = new Date();
//     const dashboard = await buildDashboard({ from: startOfDay(now), to: endOfDay(now) });

//     return res.status(200).json({ message: "Dashboard summary fetched successfully", data: encryptData(dashboard) });
//   } catch (error) {
//     logger.error(`GetSummary error: ${error.message}`);
//     return res.status(500).json({ message: "Server error" });
//   }
// };

// const GetCharts = async (req, res) => {
//   try {
//     logger.info("Get Dashboard Charts request received from Admin");
//     const result = await validateAdminRequest(req, res);
//     if (result.error) return res.status(result.status).json({ message: result.message });

//     const payload = result.data || {};
//     const to = payload.to_date ? endOfDay(payload.to_date) : endOfDay(new Date());
//     const from = payload.from_date
//       ? startOfDay(payload.from_date)
//       : startOfDay(new Date(to.getTime() - 6 * 24 * 60 * 60 * 1000));

//     if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
//       return res.status(400).json({ message: "Invalid date range" });
//     }

//     const dateFilter = { createdAt: { $gte: from, $lte: to } };

//     const [dailySales, bills, reservations, tables] = await Promise.all([
//       Bill.aggregate([
//         { $match: { ...dateFilter, status: "paid", delete: false } },
//         { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, total_sales: { $sum: "$total_amount" }, bill_count: { $sum: 1 } } },
//         { $sort: { _id: 1 } },
//       ]),
//       Bill.find({ ...dateFilter, delete: false }).select("order_type status").lean(),
//       Reservation.find({ createdAt: { $gte: from, $lte: to }, delete: false }).select("status").lean(),
//       Table.find({ delete: false, active: true }).select("status").lean(),
//     ]);

//     const orderTypeBreakdown = bills.reduce((acc, b) => {
//       acc[b.order_type] = (acc[b.order_type] || 0) + 1;
//       return acc;
//     }, { dine_in: 0, takeaway: 0, delivery: 0 });

//     const reservationStatusBreakdown = reservations.reduce((acc, r) => {
//       acc[r.status] = (acc[r.status] || 0) + 1;
//       return acc;
//     }, { confirmed: 0, seated: 0, cancelled: 0, completed: 0 });

//     const tableStatusBreakdown = tables.reduce((acc, t) => {
//       acc[t.status] = (acc[t.status] || 0) + 1;
//       return acc;
//     }, { available: 0, occupied: 0, reserved: 0 });

//     const charts = {
//       range: { from, to },
//       daily_sales_trend: dailySales.map((d) => ({
//         date: d._id,
//         total_sales: Math.round(d.total_sales * 100) / 100,
//         bill_count: d.bill_count,
//       })),
//       order_type_breakdown: orderTypeBreakdown,
//       reservation_status_breakdown: reservationStatusBreakdown,
//       table_status_breakdown: tableStatusBreakdown,
//     };

//     return res.status(200).json({ message: "Dashboard charts fetched successfully", data: encryptData(charts) });
//   } catch (error) {
//     logger.error(`GetCharts error: ${error.message}`);
//     return res.status(500).json({ message: "Server error" });
//   }
// };

// const GetDateRangeSummary = async (req, res) => {
//   try {
//     logger.info("Get Dashboard Date-Range Summary request received from Admin");
//     const result = await validateAdminRequest(req, res);
//     if (result.error) return res.status(result.status).json({ message: result.message });

//     const payload = result.data || {};
//     if (!payload.from_date || !payload.to_date) {
//       return res.status(400).json({ message: "from_date and to_date are required" });
//     }

//     const from = startOfDay(payload.from_date);
//     const to = endOfDay(payload.to_date);
//     if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
//       return res.status(400).json({ message: "Invalid date range" });
//     }

//     const dashboard = await buildDashboard({ from, to });
//     return res.status(200).json({ message: "Dashboard date-range summary fetched successfully", data: encryptData(dashboard) });
//   } catch (error) {
//     logger.error(`GetDateRangeSummary error: ${error.message}`);
//     return res.status(500).json({ message: "Server error" });
//   }
// };

// module.exports = { GetSummary, GetDateRangeSummary, GetCharts };
const Bill = require("../models/Bill");
const Reservation = require("../models/Reservation");
const InventoryItem = require("../models/InventoryItem");
const InventoryLog = require("../models/InventoryLog");
const PurchaseEntry = require("../models/PurchaseEntry");
const Table = require("../models/Table");
const Customer = require("../models/Customer");
const MenuItem = require("../models/MenuItem");
const Manager = require("../models/Manager");
const Payment = require("../models/Payment");
const Expense = require("../models/Expense");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { startOfDay, endOfDay, toDateStr } = require("../utils/dateHelpers");

const dashboardData = async (req, res) => {
  try {
    logger.info("Dashboard Analytics API Called");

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
      summary,
      finance,
      reservations,
      tables,
      inventory,
      charts,
      alerts,
      recentActivity
    ] = await Promise.all([
      summaryAnalytics(from, to, todayStart, todayEnd),
      financeAnalytics(from, to),
      reservationAnalytics(from, to),
      tableAnalytics(),
      inventoryAnalytics(from, to),
      chartAnalytics(from, to),
      alertAnalytics(todayStart, todayEnd),
      recentActivityFeed()
    ]);

    return res.status(200).json({
      success: true,
      message: "Dashboard Data Fetched Successfully",
      data: encryptData({
        range: { from, to },
        summary,
        finance,
        reservations,
        tables,
        inventory,
        charts,
        alerts,
        recent_activity: recentActivity
      })
    });

  } catch (err) {
    logger.error(`Dashboard Error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

module.exports = { dashboardData };

/* ============================ ANALYTICS ============================ */

const notDeleted = { delete: false };
const activeNotDeleted = { active: true, delete: false };

async function summaryAnalytics(from, to, todayStart, todayEnd) {
  const dateFilter = { createdAt: { $gte: from, $lte: to } };

  const [
    paidAgg,
    cancelledBills,
    openBills,
    customersCount,
    menuItemsCount,
    managersCount,
    todaysPaidAgg
  ] = await Promise.all([
    Bill.aggregate([
      { $match: { ...dateFilter, status: "paid", delete: false } },
      {
        $group: {
          _id: null,
          total_sales: { $sum: "$total_amount" },
          total_tax: { $sum: "$tax_amount" },
          total_discount: { $sum: "$discount_amount" },
          bill_count: { $sum: 1 }
        }
      }
    ]),

    Bill.countDocuments({ ...dateFilter, status: "cancelled", delete: false }),
    Bill.countDocuments({ ...dateFilter, status: "open", delete: false }),
    Customer.countDocuments(notDeleted),
    MenuItem.countDocuments(activeNotDeleted),
    Manager.countDocuments(activeNotDeleted),

    Bill.aggregate([
      { $match: { createdAt: { $gte: todayStart, $lte: todayEnd }, status: "paid", delete: false } },
      { $group: { _id: null, total: { $sum: "$total_amount" }, count: { $sum: 1 } } }
    ])
  ]);

  const agg = paidAgg[0] || { total_sales: 0, total_tax: 0, total_discount: 0, bill_count: 0 };

  return {
    total_sales: Math.round(agg.total_sales * 100) / 100,
    total_tax: Math.round(agg.total_tax * 100) / 100,
    total_discount: Math.round(agg.total_discount * 100) / 100,
    paid_bill_count: agg.bill_count,
    cancelled_bill_count: cancelledBills,
    open_bill_count: openBills,
    total_customers: customersCount,
    total_menu_items: menuItemsCount,
    total_managers: managersCount,
    todays_sales: {
      total: todaysPaidAgg[0]?.total || 0,
      bill_count: todaysPaidAgg[0]?.count || 0
    }
  };
}

async function financeAnalytics(from, to) {
  const [salesAgg, avgAgg, paymentMethodBreakdown, expenseBreakdown, purchaseAgg] = await Promise.all([
    Bill.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, status: "paid", delete: false } },
      { $group: { _id: "$order_type", total_sales: { $sum: "$total_amount" }, bill_count: { $sum: 1 } } },
      { $sort: { total_sales: -1 } }
    ]),

    Bill.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, status: "paid", delete: false } },
      { $group: { _id: null, avg_bill_value: { $avg: "$total_amount" } } }
    ]),

    Payment.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: "$payment_method_id", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $lookup: { from: "paymentmethods", localField: "_id", foreignField: "_id", as: "method" } },
      { $unwind: { path: "$method", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, payment_method: { $ifNull: ["$method.name", "Unknown"] }, total: 1, count: 1 } },
      { $sort: { total: -1 } }
    ]),

    Expense.aggregate([
      { $match: { expense_date: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: "$category_id", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $lookup: { from: "expensecategories", localField: "_id", foreignField: "_id", as: "category" } },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, category: { $ifNull: ["$category.name", "Uncategorized"] }, total: 1, count: 1 } },
      { $sort: { total: -1 } }
    ]),

    PurchaseEntry.aggregate([
      { $match: { purchase_date: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: null, total: { $sum: "$total_amount" }, count: { $sum: 1 } } }
    ])
  ]);

  const totalSales = salesAgg.reduce((sum, r) => sum + r.total_sales, 0);
  const totalExpense = expenseBreakdown.reduce((sum, r) => sum + r.total, 0);

  return {
    revenue_by_order_type: salesAgg,
    average_bill_value: Math.round((avgAgg[0]?.avg_bill_value || 0) * 100) / 100,
    payment_method_breakdown: paymentMethodBreakdown,
    expense_by_category: expenseBreakdown,
    total_expense: Math.round(totalExpense * 100) / 100,
    inventory_purchase_cost: purchaseAgg[0]?.total || 0,
    net_profit_estimate: Math.round((totalSales - totalExpense) * 100) / 100
  };
}

async function reservationAnalytics(from, to) {
  const todayStr = toDateStr(new Date());
  const next7Str = toDateStr(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

  const [totalInRange, byStatusAgg, upcomingAgg] = await Promise.all([
    Reservation.countDocuments({ createdAt: { $gte: from, $lte: to }, delete: false }),

    Reservation.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),

    Reservation.aggregate([
      {
        $match: {
          reservation_date: { $gte: todayStr, $lte: next7Str },
          status: { $in: ["confirmed", "seated"] },
          delete: false
        }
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
                status: 1
              }
            }
          ]
        }
      }
    ])
  ]);

  const statusCounts = byStatusAgg.reduce((acc, r) => {
    acc[r._id] = r.count;
    return acc;
  }, { confirmed: 0, seated: 0, cancelled: 0, completed: 0 });

  return {
    total: totalInRange,
    by_status: statusCounts,
    upcoming_next_7_days: {
      count: upcomingAgg[0]?.count?.[0]?.total || 0,
      list: upcomingAgg[0]?.list || []
    }
  };
}

async function tableAnalytics() {
  const tables = await Table.find({ delete: false, active: true })
    .select("floor table_number seating_capacity status")
    .lean();

  const statusCounts = tables.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, { available: 0, occupied: 0, reserved: 0 });

  return {
    total_tables: tables.length,
    total_seating_capacity: tables.reduce((sum, t) => sum + (t.seating_capacity || 0), 0),
    by_status: statusCounts
  };
}

async function inventoryAnalytics(from, to) {
  const [totalItems, lowStockItems, valueAgg, recentPurchases] = await Promise.all([
    InventoryItem.countDocuments(activeNotDeleted),

    InventoryItem.find({
      ...activeNotDeleted,
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] }
    }).select("name unit current_stock low_stock_threshold purchase_price").lean(),

    InventoryItem.aggregate([
      { $match: activeNotDeleted },
      { $group: { _id: null, total_value: { $sum: { $multiply: ["$current_stock", "$purchase_price"] } } } }
    ]),

    PurchaseEntry.find({ purchase_date: { $gte: from, $lte: to }, delete: false })
      .sort({ purchase_date: -1 })
      .limit(10)
      .select("supplier_name item_id quantity unit_price total_amount purchase_date")
      .populate("item_id", "name unit")
      .lean()
  ]);

  return {
    total_items: totalItems,
    low_stock_count: lowStockItems.length,
    low_stock_list: lowStockItems,
    total_inventory_value: Math.round((valueAgg[0]?.total_value || 0) * 100) / 100,
    recent_purchases: recentPurchases
  };
}

async function chartAnalytics(from, to) {
  const dateFilter = { createdAt: { $gte: from, $lte: to } };

  const [dailySalesTrend, orderTypeBreakdown, reservationStatusAgg, tables, expenseByCategory] = await Promise.all([
    Bill.aggregate([
      { $match: { ...dateFilter, status: "paid", delete: false } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          total_sales: { $sum: "$total_amount" },
          bill_count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),

    Bill.aggregate([
      { $match: { ...dateFilter, delete: false } },
      { $group: { _id: "$order_type", count: { $sum: 1 } } }
    ]),

    Reservation.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),

    Table.find({ delete: false, active: true }).select("status").lean(),

    Expense.aggregate([
      { $match: { expense_date: { $gte: from, $lte: to }, delete: false } },
      { $group: { _id: "$category_id", total: { $sum: "$amount" } } },
      { $lookup: { from: "expensecategories", localField: "_id", foreignField: "_id", as: "category" } },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, category: { $ifNull: ["$category.name", "Uncategorized"] }, total: 1 } }
    ])
  ]);

  const orderTypePie = orderTypeBreakdown.reduce((acc, o) => {
    acc[o._id] = o.count;
    return acc;
  }, { dine_in: 0, takeaway: 0, delivery: 0 });

  const reservationPie = reservationStatusAgg.reduce((acc, r) => {
    acc[r._id] = r.count;
    return acc;
  }, { confirmed: 0, seated: 0, cancelled: 0, completed: 0 });

  const tablePie = tables.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, { available: 0, occupied: 0, reserved: 0 });

  return {
    daily_sales_trend: dailySalesTrend.map((d) => ({
      date: d._id,
      total_sales: Math.round(d.total_sales * 100) / 100,
      bill_count: d.bill_count
    })),
    order_type_breakdown: orderTypePie,
    reservation_status_breakdown: reservationPie,
    table_status_breakdown: tablePie,
    expense_by_category: expenseByCategory
  };
}

async function alertAnalytics(todayStart, todayEnd) {
  const [lowStockCount, openBillsToday, cancelledReservationsToday] = await Promise.all([
    InventoryItem.countDocuments({
      ...activeNotDeleted,
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] }
    }),

    Bill.countDocuments({ createdAt: { $gte: todayStart, $lte: todayEnd }, status: "open", delete: false }),

    Reservation.countDocuments({
      createdAt: { $gte: todayStart, $lte: todayEnd },
      status: "cancelled",
      delete: false
    })
  ]);

  return {
    low_stock_items: lowStockCount,
    open_bills_today: openBillsToday,
    cancelled_reservations_today: cancelledReservationsToday
  };
}

async function recentActivityFeed() {
  const [recentBills, recentReservations, recentInventoryLogs] = await Promise.all([
    Bill.find({ delete: false })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("bill_number status total_amount order_type table_id createdAt")
      .lean(),

    Reservation.find({ delete: false })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("customer_name customer_mobile party_size table_id reservation_date reservation_time status createdAt")
      .lean(),

    InventoryLog.find({ delete: false })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("item_id", "name unit")
      .lean()
  ]);

  return {
    bills: recentBills,
    reservations: recentReservations,
    inventory_logs: recentInventoryLogs
  };
}