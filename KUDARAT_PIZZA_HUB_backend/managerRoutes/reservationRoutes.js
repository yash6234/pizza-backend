const express = require("express");
const router = express.Router();
const { CheckAvailability, CreateReservation, CancelReservation, ListReservations } = require("../managerControllers/reservationController");

router.get("/availability/:data", CheckAvailability);
router.get("/create/:data", CreateReservation);
router.get("/cancel/:data", CancelReservation);
router.get("/list/:data", ListReservations);

module.exports = router;
