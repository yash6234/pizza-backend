const express = require("express");
const router = express.Router();
const { CheckAvailability, CreateReservation, CancelReservation, ListReservations, MarkSeated, MarkCompleted } = require("../managerControllers/reservationController");

router.get("/availability/:data", CheckAvailability);
router.get("/create/:data", CreateReservation);
router.get("/cancel/:data", CancelReservation);
router.get("/seat/:data", MarkSeated);
router.get("/complete/:data", MarkCompleted);
router.get("/list/:data", ListReservations);

module.exports = router;
