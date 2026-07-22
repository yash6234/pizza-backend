const express = require("express");
const router = express.Router();

router.use("/restaurant", require("./restaurantRoutes"));
router.use("/menu", require("./menuRoutes"));
router.use("/inventory", require("./inventoryMasterRoutes"));
router.use("/tables", require("./tableMasterRoutes"));
router.use("/floors", require("./floorRoutes"));
router.use("/seating", require("./seatingRoutes"));
router.use("/accounts", require("./accountsMasterRoutes"));
router.use("/users", require("./managerMasterRoutes"));
router.use("/website", require("./websiteConfigRoutes"));

module.exports = router;
