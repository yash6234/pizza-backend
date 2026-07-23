require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const { logger } = require("./utils/logger");
const { requestLogger } = require("./middlewares/requestLogger");
const Admin = require("./models/Admin");

const app = express();

app.use(cors({
  origin: "*",
  methods: "*",
  allowedHeaders: "*",
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// ADMIN ROUTES
app.use("/api/admin/auth", require("./adminRoutes/authRoutes"));

app.use("/api/admin/profile", require("./adminRoutes/userProfileRoutes"));
app.use("/api/admin/masters", require("./adminRoutes/mastersRoutes"));
app.use("/api/admin/dashboard", require("./adminRoutes/dashboardRoutes"));
app.use("/api/admin/billing", require("./adminRoutes/billingRoutes"));
app.use("/api/admin/reservations", require("./adminRoutes/reservationRoutes"));
app.use("/api/admin/reports", require("./adminRoutes/reportRoutes"));
app.use("/api/admin/cms", require("./adminRoutes/websiteCmsRoutes"));
app.use("/api/admin/settings", require("./adminRoutes/settingRoutes"));
app.use("/api/admin/audit-logs", require("./adminRoutes/auditLogRoutes"));

// MANAGER ROUTES
app.use("/api/manager/auth", require("./managerRoutes/authRoutes"));
app.use("/api/manager/dashboard", require("./managerRoutes/dashboardRoutes"));
app.use("/api/manager/menu", require("./managerRoutes/menuRoutes"));
app.use("/api/manager/tables", require("./managerRoutes/tableRoutes"));
app.use("/api/manager/reservations", require("./managerRoutes/reservationRoutes"));
app.use("/api/manager/billing", require("./managerRoutes/billingRoutes"));
app.use("/api/manager/inventory", require("./managerRoutes/inventoryRoutes"));
app.use("/api/manager/purchases", require("./managerRoutes/purchaseRoutes"));
app.use("/api/manager/expenses", require("./managerRoutes/expenseRoutes"));
app.use("/api/manager/customers", require("./managerRoutes/customerRoutes"));
app.use("/api/manager/reports", require("./managerRoutes/reportRoutes"));
app.use("/api/manager/cms", require("./managerRoutes/websiteCmsRoutes"));

// PUBLIC ROUTES (Customer Website - no auth)
app.use("/api/public", require("./commonRoutes/publicRoutes"));

app.get("/health", (req, res) => res.json({ status: "OK" }));

module.exports = app;

// Only connect to Mongo and start listening when this file is run directly
// (`node server.js` / `npm start`) - not when required by tests via supertest.
if (require.main === module) {
  mongoose.connect(process.env.DB_URL)
    .then(async () => {
      logger.info("MongoDB connected");

      try {
        const adminExists = await Admin.findOne({ email: process.env.SEED_ADMIN_EMAIL });

        if (!adminExists) {
          await Admin.create({
            name: process.env.SEED_ADMIN_NAME,
            mobile_no: process.env.SEED_ADMIN_MOBILE,
            email: process.env.SEED_ADMIN_EMAIL,
            password: process.env.SEED_ADMIN_PASSWORD,
            isVerified: true,
          });
          logger.info("Default Admin created");
        } else {
          logger.info("Default Admin already exists");
        }
      } catch (error) {
        logger.error(`Error creating default Admin: ${error.message}`);
      }
    })
    .catch((error) => logger.error(`MongoDB connection error: ${error.message}`));

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => logger.info(`Server running on port ${PORT}`));
}
