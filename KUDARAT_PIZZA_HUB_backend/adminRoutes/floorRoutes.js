const express = require("express");
const router = express.Router();
const { AddFloor, EditFloor, RemoveFloor, ListFloors } = require("../adminControllers/floorMasterController");

router.get("/add/:data", AddFloor);
router.get("/edit/:data", EditFloor);
router.get("/remove/:data", RemoveFloor);
router.get("/list/:data", ListFloors);

module.exports = router;
