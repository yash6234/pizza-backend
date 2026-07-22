const express = require("express");
const router = express.Router();
const { ViewWebsiteConfig, EditWebsiteConfig } = require("../adminControllers/websiteConfigController");

router.get("/view/:data", ViewWebsiteConfig);
router.get("/edit/:data", EditWebsiteConfig);

module.exports = router;
