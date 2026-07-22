const express = require("express");
const router = express.Router();
const { ViewSettings, EditSettings } = require("../adminControllers/settingsController");

router.get("/view/:data", ViewSettings);
router.get("/edit/:data", EditSettings);

module.exports = router;
