/**
 * Verifies dashboard demo seed data via the live dashboard API.
 * Run: node utils/verifyDashboardDemo.js
 */
require("dotenv").config();
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../server");
const Admin = require("../models/Admin");
const Bill = require("../models/Bill");
const Expense = require("../models/Expense");
const Table = require("../models/Table");
const { encryptData, decryptData } = require("./enc_dec_admin");
const jwt = require("jsonwebtoken");

const buildAdminEnvelope = (admin, extraFields = {}) => {
  const token = jwt.sign(
    { id: admin._id.toString(), mobile_no: admin.mobile_no, email: admin.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );

  const session = encryptData({
    token,
    id: admin._id.toString(),
    mobile_no: admin.mobile_no,
    email: admin.email,
  });

  return encodeURIComponent(encryptData({
    data: session,
    ...extraFields,
  }));
};

async function printMongoCounts() {
  const counts = {
    paid_bills: await Bill.countDocuments({ status: "paid", delete: false }),
    open_bills: await Bill.countDocuments({ status: "open", delete: false }),
    expenses: await Expense.countDocuments({ delete: false }),
    tables: await Table.countDocuments({ active: true, delete: false }),
  };
  console.log("MongoDB counts:", JSON.stringify(counts, null, 2));
  return counts;
}

async function main() {
  await mongoose.connect(process.env.DB_URL);

  const counts = await printMongoCounts();

  const admin = await Admin.findOne({ active: true, delete: false, isVerified: true });
  if (!admin) {
    throw new Error("No verified admin found. Start the server once to seed the default admin.");
  }

  const envelope = buildAdminEnvelope(admin);
  const res = await request(app).get(`/api/admin/dashboard/dashboard-data/${envelope}`);

  if (res.status !== 200) {
    throw new Error(`Dashboard API failed (${res.status}): ${JSON.stringify(res.body)}`);
  }

  const dashboard = decryptData(res.body.data);

  console.log("\nDashboard API verification:");
  console.log(JSON.stringify({
    success: res.body.success,
    message: res.body.message,
    summary: dashboard.summary,
    finance: {
      total_expense: dashboard.finance?.total_expense,
      inventory_purchase_cost: dashboard.finance?.inventory_purchase_cost,
      net_profit_estimate: dashboard.finance?.net_profit_estimate,
      paid_bill_count_via_payment_breakdown: dashboard.finance?.payment_method_breakdown?.length,
    },
    reservations_total: dashboard.reservations?.total,
    tables_total: dashboard.tables?.total_tables,
    inventory_low_stock: dashboard.inventory?.low_stock_count,
    alerts: dashboard.alerts,
    recent_bills: dashboard.recent_activity?.bills?.length,
  }, null, 2));

  if (dashboard.summary.paid_bill_count < counts.paid_bills) {
    throw new Error("Dashboard paid_bill_count is lower than MongoDB paid bill count.");
  }

  if (dashboard.summary.total_sales <= 0) {
    throw new Error("Dashboard total_sales should be greater than 0 after seeding.");
  }

  console.log("\nVerification passed.");
  await mongoose.disconnect();
  process.exit(0);
}

main().catch(async (err) => {
  console.error("Verification failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
