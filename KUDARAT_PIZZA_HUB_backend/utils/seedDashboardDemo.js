/**
 * Seeds MongoDB with demo data for the Admin Dashboard (dev/testing only).
 * Run: node utils/seedDashboardDemo.js
 *
 * Dashboard has no own collection — it aggregates bills, payments, expenses,
 * purchaseentries, reservations, tables, inventoryitems, and inventorylogs.
 */
require("dotenv").config();
const mongoose = require("mongoose");

const Table = require("../models/Table");
const PaymentMethod = require("../models/PaymentMethod");
const ExpenseCategory = require("../models/ExpenseCategory");
const InventoryCategory = require("../models/InventoryCategory");
const InventoryItem = require("../models/InventoryItem");
const MenuCategory = require("../models/MenuCategory");
const MenuItem = require("../models/MenuItem");
const Customer = require("../models/Customer");
const Manager = require("../models/Manager");
const Bill = require("../models/Bill");
const Payment = require("../models/Payment");
const Expense = require("../models/Expense");
const PurchaseEntry = require("../models/PurchaseEntry");
const Reservation = require("../models/Reservation");
const InventoryLog = require("../models/InventoryLog");

const SEED_TAG = "dashboard-demo";

const toDateStr = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(12, 0, 0, 0);
  return d;
};

async function findOrCreateMasters() {
  let paymentMethod = await PaymentMethod.findOne({ active: true, delete: false });
  if (!paymentMethod) {
    paymentMethod = await PaymentMethod.create({ name: "Cash", code: "CASH", active: true, delete: false });
  }

  let expenseCategory = await ExpenseCategory.findOne({ active: true, delete: false });
  if (!expenseCategory) {
    expenseCategory = await ExpenseCategory.create({ name: "Utilities", active: true, delete: false });
  }

  let inventoryCategory = await InventoryCategory.findOne({ active: true, delete: false });
  if (!inventoryCategory) {
    inventoryCategory = await InventoryCategory.create({ name: "Raw Materials", active: true, delete: false });
  }

  let inventoryItem = await InventoryItem.findOne({ active: true, delete: false });
  if (!inventoryItem) {
    inventoryItem = await InventoryItem.create({
      category_id: inventoryCategory._id,
      name: "Mozzarella Cheese",
      unit: "kg",
      current_stock: 20,
      low_stock_threshold: 10,
      purchase_price: 50,
      active: true,
      delete: false,
    });
  }

  let table = await Table.findOne({ active: true, delete: false });
  if (!table) {
    table = await Table.create({
      floor: "Ground",
      table_number: "DEMO-T1",
      seating_capacity: 4,
      status: "available",
      active: true,
      delete: false,
    });
  }

  let menuCategory = await MenuCategory.findOne({ active: true, delete: false });
  if (!menuCategory) {
    menuCategory = await MenuCategory.create({ name: "Pizzas", active: true, delete: false });
  }

  let menuItem = await MenuItem.findOne({ active: true, delete: false });
  if (!menuItem) {
    menuItem = await MenuItem.create({
      category_id: menuCategory._id,
      name: "Margherita",
      price: 250,
      active: true,
      delete: false,
    });
  }

  let customer = await Customer.findOne({ mobile: "9000000001", delete: false });
  if (!customer) {
    customer = await Customer.create({
      name: "Demo Customer",
      mobile: "9000000001",
      email: "demo@example.com",
      active: true,
      delete: false,
    });
  }

  let manager = await Manager.findOne({ active: true, delete: false });
  if (!manager) {
    throw new Error("No active manager found. Start the server once to seed SEED_MANAGER_* or create a manager via Admin API.");
  }

  return {
    paymentMethod,
    expenseCategory,
    inventoryItem,
    table,
    menuItem,
    customer,
    manager,
  };
}

async function seedOperationalData(refs) {
  const existing = await Bill.countDocuments({ bill_number: /^DEMO-BILL-/ });
  if (existing > 0) {
    console.log(`Skipping operational seed — ${existing} demo bill(s) already exist.`);
    return;
  }

  const { paymentMethod, expenseCategory, inventoryItem, table, menuItem, customer, manager } = refs;
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 2);

  const billSpecs = [
    { daysAgo: 0, orderType: "dine_in", subtotal: 500, tax: 25, total: 525 },
    { daysAgo: 1, orderType: "takeaway", subtotal: 800, tax: 40, total: 840 },
    { daysAgo: 3, orderType: "delivery", subtotal: 1200, tax: 60, total: 1260 },
    { daysAgo: 5, orderType: "dine_in", subtotal: 650, tax: 32.5, total: 682.5 },
  ];

  for (let i = 0; i < billSpecs.length; i += 1) {
    const spec = billSpecs[i];
    const createdAt = daysAgo(spec.daysAgo);
    const billNumber = `DEMO-BILL-${String(i + 1).padStart(4, "0")}`;

    const bill = await Bill.create({
      bill_number: billNumber,
      table_id: table._id,
      customer_id: customer._id,
      order_type: spec.orderType,
      items: [{
        menu_item_id: menuItem._id,
        name: menuItem.name,
        price: spec.subtotal,
        quantity: 1,
        amount: spec.subtotal,
      }],
      subtotal: spec.subtotal,
      discount_amount: 0,
      tax_amount: spec.tax,
      total_amount: spec.total,
      paid_amount: spec.total,
      status: "paid",
      created_by: manager._id,
      active: true,
      delete: false,
      createdAt,
      updatedAt: createdAt,
    });

    await Payment.create({
      bill_id: bill._id,
      payment_method_id: paymentMethod._id,
      amount: spec.total,
      received_by: manager._id,
      active: true,
      delete: false,
      createdAt,
      updatedAt: createdAt,
    });
  }

  await Bill.create({
    bill_number: "DEMO-BILL-OPEN-0001",
    table_id: table._id,
    order_type: "dine_in",
    items: [],
    subtotal: 300,
    discount_amount: 0,
    tax_amount: 15,
    total_amount: 315,
    paid_amount: 0,
    status: "open",
    created_by: manager._id,
    active: true,
    delete: false,
    createdAt: now,
    updatedAt: now,
  });

  await Expense.create({
    category_id: expenseCategory._id,
    amount: 200,
    expense_date: daysAgo(1),
    paid_to: "Electricity Board",
    notes: SEED_TAG,
    created_by: manager._id,
    active: true,
    delete: false,
  });

  await Expense.create({
    category_id: expenseCategory._id,
    amount: 350,
    expense_date: daysAgo(4),
    paid_to: "Water Supplier",
    notes: SEED_TAG,
    created_by: manager._id,
    active: true,
    delete: false,
  });

  await PurchaseEntry.create({
    supplier_name: "Dairy Supplier",
    item_id: inventoryItem._id,
    quantity: 10,
    unit_price: 50,
    total_amount: 500,
    purchase_date: daysAgo(2),
    notes: SEED_TAG,
    created_by: manager._id,
    active: true,
    delete: false,
  });

  inventoryItem.current_stock = 5;
  inventoryItem.low_stock_threshold = 10;
  inventoryItem.purchase_price = 50;
  await inventoryItem.save();

  await Reservation.create({
    customer_name: "John Doe",
    customer_mobile: "9876543210",
    table_id: table._id,
    party_size: 4,
    reservation_date: toDateStr(tomorrow),
    reservation_time: "19:30",
    status: "confirmed",
    notes: SEED_TAG,
    created_by: manager._id,
    active: true,
    delete: false,
    createdAt: daysAgo(0),
  });

  await Reservation.create({
    customer_name: "Jane Smith",
    customer_mobile: "9876543211",
    table_id: table._id,
    party_size: 2,
    reservation_date: toDateStr(tomorrow),
    reservation_time: "20:00",
    status: "confirmed",
    notes: SEED_TAG,
    created_by: manager._id,
    active: true,
    delete: false,
    createdAt: daysAgo(2),
  });

  await InventoryLog.create({
    item_id: inventoryItem._id,
    type: "in",
    quantity: 10,
    resulting_stock: 15,
    notes: SEED_TAG,
    performed_by: manager._id,
    active: true,
    delete: false,
    createdAt: daysAgo(2),
  });

  console.log("Operational dashboard demo data inserted.");
}

async function printCounts() {
  const counts = {
    paid_bills: await Bill.countDocuments({ status: "paid", delete: false }),
    open_bills: await Bill.countDocuments({ status: "open", delete: false }),
    payments: await Payment.countDocuments({ delete: false }),
    expenses: await Expense.countDocuments({ delete: false }),
    purchaseentries: await PurchaseEntry.countDocuments({ delete: false }),
    reservations: await Reservation.countDocuments({ delete: false }),
    tables: await Table.countDocuments({ active: true, delete: false }),
    inventoryitems: await InventoryItem.countDocuments({ active: true, delete: false }),
    low_stock: await InventoryItem.countDocuments({
      active: true,
      delete: false,
      $expr: { $lte: ["$current_stock", "$low_stock_threshold"] },
    }),
    customers: await Customer.countDocuments({ delete: false }),
    menuitems: await MenuItem.countDocuments({ active: true, delete: false }),
    managers: await Manager.countDocuments({ active: true, delete: false }),
  };
  console.log("\nDashboard source collection counts:");
  console.log(JSON.stringify(counts, null, 2));
}

async function main() {
  await mongoose.connect(process.env.DB_URL);
  console.log("MongoDB connected:", process.env.DB_URL);

  const refs = await findOrCreateMasters();
  console.log("Master references ready.");

  await seedOperationalData(refs);
  await printCounts();

  await mongoose.disconnect();
  console.log("\nDone. Fetch dashboard via GET /api/admin/dashboard/dashboard-data/:data");
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
