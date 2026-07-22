const express = require("express");
const router = express.Router();
const {
  tableData, CheckAvailability, CreateReservation, CancelReservation, ListReservations, FetchReservation,
} = require("../adminControllers/reservationController");

router.get("/table-data/:data", tableData);
router.get("/availability/:data", CheckAvailability);
router.get("/create/:data", CreateReservation);
router.get("/cancel/:data", CancelReservation);
router.get("/list/:data", ListReservations);
router.get("/fetch/:data", FetchReservation);

module.exports = router;
