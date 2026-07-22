const express = require("express");
const router = express.Router();
const {
  AddRole, EditRole, RemoveRole, ListRoles,
  AddManager, EditManager, RemoveManager, ListManagers, GetManager,
} = require("../adminControllers/managerMasterController");

router.get("/role/add/:data", AddRole);
router.get("/role/edit/:data", EditRole);
router.get("/role/remove/:data", RemoveRole);
router.get("/role/list/:data", ListRoles);

router.get("/manager/add/:data", AddManager);
router.get("/manager/edit/:data", EditManager);
router.get("/manager/remove/:data", RemoveManager);
router.get("/manager/list/:data", ListManagers);
router.get("/manager/get/:data", GetManager);

module.exports = router;
