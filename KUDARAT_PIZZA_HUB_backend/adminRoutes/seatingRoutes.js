const express = require("express");
const router = express.Router();
const {
  AddSeatingType,
  EditSeatingType,
  RemoveSeatingType,
  ListSeatingTypes,
} = require("../adminControllers/seatingMasterController");

router.get("/add/:data", AddSeatingType);
router.get("/edit/:data", EditSeatingType);
router.get("/remove/:data", RemoveSeatingType);
router.get("/list/:data", ListSeatingTypes);

module.exports = router;
