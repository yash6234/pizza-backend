const { encryptData } = require("../utils/enc_dec_manager");
const { logger } = require("../utils/logger");
const { validateManagerRequest } = require("../middlewares/managerValidation");
const Reservation = require("../models/Reservation");
const Table = require("../models/Table");

const toOptionalString = (value) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized === "" ? undefined : normalized;
};

const todayKey = () => new Date().toISOString().slice(0, 10);

const CheckAvailability = async (req, res) => {
  try {
    logger.info("Check Reservation Availability request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const { table_id, reservation_date, reservation_time } = payload;
    if (!table_id || !reservation_date || !reservation_time) {
      return res.status(400).json({ message: "table_id, reservation_date and reservation_time are required" });
    }

    const conflict = await Reservation.findOne({
      table_id, reservation_date, reservation_time,
      status: { $in: ["confirmed", "seated"] },
      delete: false,
    }).lean();

    return res.status(200).json({
      message: "Availability checked",
      data: encryptData({ available: !conflict }),
    });
  } catch (error) {
    logger.error(`CheckAvailability error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const CreateReservation = async (req, res) => {
  try {
    logger.info("Create Reservation request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const customerName = toOptionalString(payload.customer_name);
    const customerMobile = toOptionalString(payload.customer_mobile);
    const { table_id, reservation_date, reservation_time } = payload;

    if (!customerName || !customerMobile || !table_id || !reservation_date || !reservation_time) {
      return res.status(400).json({ message: "customer_name, customer_mobile, table_id, reservation_date and reservation_time are required" });
    }

    const table = await Table.findOne({ _id: table_id, delete: false, active: true });
    if (!table) return res.status(404).json({ message: "Table not found" });

    const conflict = await Reservation.findOne({
      table_id, reservation_date, reservation_time,
      status: { $in: ["confirmed", "seated"] },
      delete: false,
    }).lean();
    if (conflict) return res.status(409).json({ message: "Table already reserved for this date and time" });

    const reservation = new Reservation({
      customer_name: customerName,
      customer_mobile: customerMobile,
      table_id: table._id,
      party_size: Number(payload.party_size) || 1,
      reservation_date,
      reservation_time,
      notes: toOptionalString(payload.notes),
      created_by: result.user._id,
      created_by_role: "manager",
    });
    await reservation.save();

    if (reservation_date === todayKey() && table.status === "available") {
      table.status = "reserved";
      await table.save();
    }

    logger.info(`AUDIT_EVENT: Reservation Created - ${result.user.email} - ${reservation._id}`);
    return res.status(200).json({ message: "Reservation created successfully", data: encryptData(reservation) });
  } catch (error) {
    logger.error(`CreateReservation error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const CancelReservation = async (req, res) => {
  try {
    logger.info("Cancel Reservation request received from Manager");
    const result = await validateManagerRequest(req, res);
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
    logger.error(`CancelReservation error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const ListReservations = async (req, res) => {
  try {
    logger.info("List Reservations request received from Manager");
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const filter = { delete: false };
    if (payload.reservation_date) filter.reservation_date = payload.reservation_date;
    if (payload.status) filter.status = payload.status;

    const reservations = await Reservation.find(filter).populate("table_id", "floor table_number").sort({ reservation_date: -1, reservation_time: -1 }).lean();
    return res.status(200).json({ message: "Reservations fetched successfully", data: encryptData(reservations) });
  } catch (error) {
    logger.error(`ListReservations error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

const setReservationStatus = (status) => async (req, res) => {
  try {
    logger.info(`Set Reservation Status (${status}) request received from Manager`);
    const result = await validateManagerRequest(req, res);
    if (result.error) return res.status(result.status).json({ message: result.message });

    const payload = result.data || {};
    const reservation = await Reservation.findOne({ _id: payload.reservation_id, delete: false });
    if (!reservation) return res.status(404).json({ message: "Reservation not found" });

    reservation.status = status;
    await reservation.save();

    logger.info(`AUDIT_EVENT: Reservation Status Changed to ${status} - ${result.user.email} - ${reservation._id}`);
    return res.status(200).json({ message: `Reservation marked ${status}`, data: encryptData(reservation) });
  } catch (error) {
    logger.error(`setReservationStatus(${status}) error: ${error.message}`);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  CheckAvailability, CreateReservation, CancelReservation, ListReservations,
  MarkSeated: setReservationStatus("seated"),
  MarkCompleted: setReservationStatus("completed"),
};
