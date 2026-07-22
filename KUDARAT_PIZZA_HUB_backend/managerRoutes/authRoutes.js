const express = require("express");
const router = express.Router();
const { Login, VerifyOTP, Logout } = require("../managerControllers/authController");

router.get("/login/:data", Login);
router.get("/verify/:data", VerifyOTP);
router.get("/logout/:data", Logout);

module.exports = router;
