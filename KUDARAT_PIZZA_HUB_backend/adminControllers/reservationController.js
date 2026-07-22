const Bill = require("../models/Bill");
const Table = require("../models/Table");
const Reservation = require("../models/Reservation");
const { validateAdminRequest } = require("../middlewares/adminValidation");
const { encryptData } = require("../utils/enc_dec_admin");
const { logger } = require("../utils/logger");
const { startOfDay, endOfDay, toDateStr } = require("../utils/dateHelpers");

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const todayKey = () => toDateStr(new Date());

const tableData = async (req, res) => {
  try {
    logger.info("Admin Table & Reservation Overview API Called");

    const result = await validateAdminRequest(req, res);
    if (result.error) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    const payload = result.data || {};
    const { floor, status, reservation_date: filterDate } = payload;

    const [
      tableSummary,
      byFloor,
      tables,
      pendingBills,
      reservationsSummary,
      upcomingReservations,
    ] = await Promise.all([
      tableSummaryAnalytics({ floor, status }),
      floorBreakdownAnalytics({ floor, status }),
      tablesWithContextAnalytics({ floor, status, filterDate: filterDate || todayKey() }),
      pendingBillsAnalytics({ floor }),
      reservationsSummaryAnalytics(filterDate || todayKey()),
      upcomingReservationsFeed(filterDate || todayKey()),
    ]);

    return res.status(200).json({
      success: true,
      message: "Table Data Fetched Successfully",
      data: encryptData({
        filters: {
          floor: floor || null,
          status: status || null,
          reservation_date: filterDate || todayKey(),
        },
        table_summary: tableSummary,
        by_floor: byFloor,
        tables,
        pending_bills: pendingBills,
        reservations_summary: reservationsSummary,
        upcoming_reservations: upcomingReservations,
      }),
    });
  } catch (err) {
    logger.error(`Admin Table Overview Error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

const CheckAvailability = async (req, res) => {
  try {
    logger.info("Check Reservation Availability request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const { table_id, reservation_date, reservation_time } = payload;
    if (!table_id || !reservation_date || !reservation_time) {
      return res.status(400).json({ message: "table_id, reservation_date and reservation_time are required" });
    }

    const table = await Table.findOne({ _id: table_id, delete: false, active: true }).lean();
    if (!table) return res.status(404).json({ message: "Table not found" });

    const conflict = await Reservation.findOne({
      table_id,
      reservation_date,
      reservation_time,
      status: { $in: ["confirmed", "seated"] },
      delete: false,
    }).lean();

    const openBill = await Bill.findOne({ table_id, status: "open", delete: false })
      .select("bill_number total_amount paid_amount")
      .lean();

    return res.status(200).json({
      message: "Availability checked",
      data: encryptData({
        available: !conflict,
        table: {
          floor: table.floor,
          table_number: table.table_number,
          seating_capacity: table.seating_capacity,
          status: table.status,
        },
        has_open_bill: Boolean(openBill),
        open_bill: openBill
          ? {
              bill_number: openBill.bill_number,
              total_amount: round2(openBill.total_amount),
              paid_amount: round2(openBill.paid_amount || 0),
              balance_due: round2(Math.max(openBill.total_amount - (openBill.paid_amount || 0), 0)),
            }
          : null,
      }),
    });
  } catch (error) {
    logger.error(`Admin CheckAvailability error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const CreateReservation = async (req, res) => {
  try {
    logger.info("Create Reservation request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const customerName = toOptionalString(payload.customer_name);
    const customerMobile = toOptionalString(payload.customer_mobile);
    const { table_id, reservation_date, reservation_time } = payload;

    if (!customerName || !customerMobile || !table_id || !reservation_date || !reservation_time) {
      return res.status(400).json({
        message: "customer_name, customer_mobile, table_id, reservation_date and reservation_time are required",
      });
    }

    const partySize = Number(payload.party_size);
    if (Number.isNaN(partySize) || partySize < 1) {
      return res.status(400).json({ message: "party_size must be at least 1" });
    }

    const table = await Table.findOne({ _id: table_id, delete: false, active: true });
    if (!table) return res.status(404).json({ message: "Table not found" });

    if (partySize > table.seating_capacity) {
      return res.status(400).json({
        message: `party_size exceeds table seating capacity (${table.seating_capacity})`,
      });
    }

    const conflict = await Reservation.findOne({
      table_id,
      reservation_date,
      reservation_time,
      status: { $in: ["confirmed", "seated"] },
      delete: false,
    }).lean();
    if (conflict) return res.status(409).json({ message: "Table already reserved for this date and time" });

    const reservation = new Reservation({
      customer_name: customerName,
      customer_mobile: customerMobile,
      table_id: table._id,
      party_size: partySize,
      reservation_date,
      reservation_time,
      notes: toOptionalString(payload.notes),
      created_by: result.user._id,
      created_by_role: "admin",
    });
    await reservation.save();

    if (reservation_date === todayKey() && table.status === "available") {
      table.status = "reserved";
      await table.save();
    }

    logger.info(`AUDIT_EVENT: Reservation Created - ${result.user.email} - ${reservation._id}`);
    return res.status(200).json({ message: "Reservation created successfully", data: encryptData(reservation) });
  } catch (error) {
    logger.error(`Admin CreateReservation error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const CancelReservation = async (req, res) => {
  try {
    logger.info("Cancel Reservation request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const reservation = await Reservation.findOne({ _id: payload.reservation_id, delete: false });
    if (!reservation) return res.status(404).json({ message: "Reservation not found" });

    reservation.status = "cancelled";
    await reservation.save();

    if (reservation.reservation_date === todayKey()) {
      const table = await Table.findOne({ _id: reservation.table_id, status: "reserved" });
      if (table) {
        table.status = "available";
        await table.save();
      }
    }

    logger.info(`AUDIT_EVENT: Reservation Cancelled - ${result.user.email} - ${reservation._id}`);
    return res.status(200).json({ message: "Reservation cancelled successfully" });
  } catch (error) {
    logger.error(`Admin CancelReservation error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListReservations = async (req, res) => {
  try {
    logger.info("List Reservations request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.reservation_date) filter.reservation_date = payload.reservation_date;
    if (payload.status) filter.status = payload.status;
    if (payload.floor) {
      const floorTables = await Table.find({ floor: payload.floor, delete: false, active: true }).select("_id").lean();
      filter.table_id = { $in: floorTables.map((t) => t._id) };
    }
    if (payload.from_date || payload.to_date) {
      filter.reservation_date = filter.reservation_date || {};
      if (typeof filter.reservation_date === "string") {
        const dateVal = filter.reservation_date;
        filter.reservation_date = { $eq: dateVal };
      }
      if (payload.from_date) filter.reservation_date.$gte = payload.from_date;
      if (payload.to_date) filter.reservation_date.$lte = payload.to_date;
    }

    const reservations = await Reservation.find(filter)
      .populate("table_id", "floor table_number seating_capacity status")
      .sort({ reservation_date: -1, reservation_time: -1 })
      .lean();

    return res.status(200).json({ message: "Reservations fetched successfully", data: encryptData(reservations) });
  } catch (error) {
    logger.error(`Admin ListReservations error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const FetchReservation = async (req, res) => {
  try {
    logger.info("Fetch Reservation detail request received from Admin");
    const result = await validateAdminRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    if (!payload.reservation_id) {
      return res.status(400).json({ message: "reservation_id is required" });
    }

    const reservation = await Reservation.findOne({ _id: payload.reservation_id, delete: false }).lean();
    if (!reservation) return res.status(404).json({ message: "Reservation not found" });

    const table = await Table.findOne({ _id: reservation.table_id, delete: false, active: true })
      .select("_id floor table_number seating_capacity status")
      .lean();

    let bill = null;
    if (reservation.bill_id) {
      bill = await Bill.findOne({ _id: reservation.bill_id, delete: false }).lean();
    } else {
      bill = await Bill.findOne({ table_id: reservation.table_id, status: "open", delete: false }).lean();
    }

    const billSummary = bill
      ? {
          _id: bill._id,
          bill_number: bill.bill_number,
          status: bill.status,
          items: bill.items.map((item) => ({
            _id: item._id,
            name: item.name,
            variant_name: item.variant_name,
            price: round2(item.price),
            quantity: item.quantity,
            amount: round2(item.amount),
            notes: item.notes,
          })),
          items_count: bill.items.length,
          subtotal: round2(bill.subtotal),
          total_amount: round2(bill.total_amount),
          paid_amount: round2(bill.paid_amount || 0),
          balance_due: round2(Math.max(bill.total_amount - (bill.paid_amount || 0), 0)),
        }
      : null;

    const hasOpenBill = Boolean(bill && bill.status === "open");

    return res.status(200).json({
      success: true,
      message: "Reservation detail fetched successfully",
      data: encryptData({
        reservation: {
          _id: reservation._id,
          customer_name: reservation.customer_name,
          customer_mobile: reservation.customer_mobile,
          party_size: reservation.party_size,
          reservation_date: reservation.reservation_date,
          reservation_time: reservation.reservation_time,
          status: reservation.status,
          notes: reservation.notes,
          bill_id: reservation.bill_id || bill?._id || null,
          created_by_role: reservation.created_by_role,
        },
        table,
        bill: billSummary,
        actions: {
          can_start_bill: reservation.status === "confirmed" && !hasOpenBill,
          can_add_items: hasOpenBill,
        },
      }),
    });
  } catch (error) {
    logger.error(`Admin FetchReservation error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  tableData, CheckAvailability, CreateReservation, CancelReservation, ListReservations, FetchReservation,
};

/* ============================ ANALYTICS ============================ */

const buildTableFilter = ({ floor, status } = {}) => {
  const filter = { delete: false, active: true };
  if (floor) filter.floor = floor;
  if (status) filter.status = status;
  return filter;
};

async function tableSummaryAnalytics({ floor, status } = {}) {
  const filter = buildTableFilter({ floor, status });
  const tables = await Table.find(filter).select("status seating_capacity").lean();

  const summary = tables.reduce(
    (acc, t) => {
      acc.total += 1;
      acc[t.status] = (acc[t.status] || 0) + 1;
      acc.total_seating_capacity += t.seating_capacity || 0;
      return acc;
    },
    { total: 0, available: 0, occupied: 0, reserved: 0, total_seating_capacity: 0 }
  );

  return summary;
}

async function floorBreakdownAnalytics({ floor, status } = {}) {
  const filter = buildTableFilter({ floor, status });
  const rows = await Table.aggregate([
    { $match: filter },
    {
      $group: {
        _id: "$floor",
        total: { $sum: 1 },
        available: { $sum: { $cond: [{ $eq: ["$status", "available"] }, 1, 0] } },
        occupied: { $sum: { $cond: [{ $eq: ["$status", "occupied"] }, 1, 0] } },
        reserved: { $sum: { $cond: [{ $eq: ["$status", "reserved"] }, 1, 0] } },
        seating_capacity: { $sum: "$seating_capacity" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return rows.map((row) => ({
    floor: row._id,
    total: row.total,
    available: row.available,
    occupied: row.occupied,
    reserved: row.reserved,
    seating_capacity: row.seating_capacity,
  }));
}

async function tablesWithContextAnalytics({ floor, status, filterDate } = {}) {
  const filter = buildTableFilter({ floor, status });
  const tables = await Table.find(filter).sort({ floor: 1, table_number: 1 }).lean();
  const tableIds = tables.map((t) => t._id);

  const [openBills, reservations] = await Promise.all([
    Bill.find({ table_id: { $in: tableIds }, status: "open", delete: false })
      .select("table_id bill_number total_amount paid_amount order_type subtotal items")
      .lean(),
    Reservation.find({
      table_id: { $in: tableIds },
      reservation_date: filterDate,
      status: { $in: ["confirmed", "seated"] },
      delete: false,
    })
      .select("_id table_id customer_name customer_mobile party_size reservation_date reservation_time status notes bill_id")
      .lean(),
  ]);

  const billByTable = openBills.reduce((acc, b) => {
    acc[String(b.table_id)] = b;
    return acc;
  }, {});

  const reservationByTable = reservations.reduce((acc, r) => {
    acc[String(r.table_id)] = r;
    return acc;
  }, {});

  return tables.map((t) => {
    const openBill = billByTable[String(t._id)];
    const reservation = reservationByTable[String(t._id)];
    const hasOpenBill = Boolean(openBill);

    return {
      _id: t._id,
      floor: t.floor,
      table_number: t.table_number,
      seating_capacity: t.seating_capacity,
      status: t.status,
      open_bill: openBill
        ? {
            _id: openBill._id,
            bill_number: openBill.bill_number,
            total_amount: round2(openBill.total_amount),
            paid_amount: round2(openBill.paid_amount || 0),
            balance_due: round2(Math.max(openBill.total_amount - (openBill.paid_amount || 0), 0)),
            order_type: openBill.order_type,
            subtotal: round2(openBill.subtotal || 0),
            items_count: openBill.items?.length || 0,
            items: (openBill.items || []).map((item) => ({
              _id: item._id,
              name: item.name,
              variant_name: item.variant_name,
              quantity: item.quantity,
              amount: round2(item.amount),
            })),
          }
        : null,
      reservation: reservation
        ? {
            _id: reservation._id,
            customer_name: reservation.customer_name,
            customer_mobile: reservation.customer_mobile,
            party_size: reservation.party_size,
            reservation_date: reservation.reservation_date,
            reservation_time: reservation.reservation_time,
            status: reservation.status,
            notes: reservation.notes,
            bill_id: reservation.bill_id || openBill?._id || null,
            can_start_bill: reservation.status === "confirmed" && !hasOpenBill,
            can_add_items: hasOpenBill,
          }
        : null,
    };
  });
}

async function pendingBillsAnalytics({ floor } = {}) {
  const billFilter = { status: "open", delete: false };
  let tableFilter = { delete: false, active: true };
  if (floor) tableFilter.floor = floor;

  const floorTables = await Table.find(tableFilter).select("_id floor table_number").lean();
  const tableMap = floorTables.reduce((acc, t) => {
    acc[String(t._id)] = t;
    return acc;
  }, {});

  billFilter.table_id = { $in: floorTables.map((t) => t._id) };

  const openBills = await Bill.find(billFilter)
    .select("bill_number table_id total_amount paid_amount order_type createdAt")
    .sort({ createdAt: -1 })
    .lean();

  return openBills
    .filter((b) => b.table_id && tableMap[String(b.table_id)])
    .map((b) => {
      const table = tableMap[String(b.table_id)];
      return {
        bill_number: b.bill_number,
        floor: table.floor,
        table_number: table.table_number,
        total_amount: round2(b.total_amount),
        paid_amount: round2(b.paid_amount || 0),
        balance_due: round2(Math.max(b.total_amount - (b.paid_amount || 0), 0)),
        order_type: b.order_type,
        createdAt: b.createdAt,
      };
    });
}

async function reservationsSummaryAnalytics(filterDate) {
  const [pendingToday, seatedToday, cancelledToday] = await Promise.all([
    Reservation.countDocuments({
      reservation_date: filterDate,
      status: "confirmed",
      delete: false,
    }),
    Reservation.countDocuments({
      reservation_date: filterDate,
      status: "seated",
      delete: false,
    }),
    Reservation.countDocuments({
      reservation_date: filterDate,
      status: "cancelled",
      delete: false,
    }),
  ]);

  return {
    pending_today: pendingToday,
    seated_today: seatedToday,
    cancelled_today: cancelledToday,
    total_active_today: pendingToday + seatedToday,
  };
}

async function upcomingReservationsFeed(filterDate) {
  return Reservation.find({
    reservation_date: { $gte: filterDate },
    status: { $in: ["confirmed", "seated"] },
    delete: false,
  })
    .populate("table_id", "floor table_number seating_capacity status")
    .sort({ reservation_date: 1, reservation_time: 1 })
    .limit(50)
    .lean();
}
