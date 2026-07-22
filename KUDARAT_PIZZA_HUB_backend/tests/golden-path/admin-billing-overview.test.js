const request = require("supertest");
const app = require("../../server");
const db = require("../helpers/db");
const InventoryLog = require("../../models/InventoryLog");
const PurchaseEntry = require("../../models/PurchaseEntry");
const Bill = require("../../models/Bill");
const Reservation = require("../../models/Reservation");
const Payment = require("../../models/Payment");
const Table = require("../../models/Table");
const {
  createManager, createAdmin, buildManagerEnvelope, buildAdminEnvelope, decryptAdminField,
} = require("../helpers/authHelpers");
const {
  createTable, createPaymentMethod, createInventoryCategory, createInventoryItem,
} = require("../helpers/fixtures");
const { toDateStr } = require("../../utils/dateHelpers");

beforeAll(async () => { await db.connect(); });
afterAll(async () => { await db.disconnect(); });
afterEach(async () => { await db.clearDatabase(); });

describe("Admin billing overview golden path", () => {
  test("billing-data reflects open bill, partial payment, occupied table, reservation, and low stock", async () => {
    const admin = await createAdmin();
    const manager = await createManager();
    const table = await createTable({ status: "occupied" });
    const paymentMethod = await createPaymentMethod();
    const invCategory = await createInventoryCategory();
    await createInventoryItem(invCategory._id, { current_stock: 2, low_stock_threshold: 5 });

    const bill = await Bill.create({
      bill_number: "BILL-TEST-0001",
      table_id: table._id,
      order_type: "dine_in",
      subtotal: 400,
      discount_amount: 50,
      tax_amount: 35,
      total_amount: 385,
      paid_amount: 100,
      status: "open",
      created_by: manager._id,
    });

    await Payment.create({
      bill_id: bill._id,
      payment_method_id: paymentMethod._id,
      amount: 100,
      received_by: manager._id,
    });

    await Reservation.create({
      customer_name: "Test Guest",
      customer_mobile: "9999999999",
      table_id: table._id,
      party_size: 4,
      reservation_date: toDateStr(new Date()),
      reservation_time: "19:00",
      status: "confirmed",
      created_by: manager._id,
    });

    const overviewRes = await request(app).get(
      `/api/admin/billing/billing-data/${buildAdminEnvelope(admin)}`
    );
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.success).toBe(true);

    const overview = decryptAdminField(overviewRes.body.data);
    expect(overview.bill_summary.open.count).toBeGreaterThanOrEqual(1);
    expect(overview.bill_summary.open.pending_collection).toBeGreaterThanOrEqual(285);
    expect(overview.payment_summary.partial_payment_count).toBeGreaterThanOrEqual(1);
    expect(overview.tables.occupied_tables.length).toBeGreaterThanOrEqual(1);
    expect(overview.tables.occupied_tables[0].bill_number).toBe("BILL-TEST-0001");
    expect(overview.reservations.pending_today.confirmed).toBeGreaterThanOrEqual(1);
    expect(overview.inventory.low_stock_count).toBeGreaterThanOrEqual(1);
    expect(overview.alerts.low_stock_items).toBeGreaterThanOrEqual(1);
    expect(overview.recent_open_bills.some((b) => b.bill_number === "BILL-TEST-0001")).toBe(true);

    const listRes = await request(app).get(
      `/api/admin/billing/list/${buildAdminEnvelope(admin, { status: "open" })}`
    );
    expect(listRes.status).toBe(200);
    const bills = decryptAdminField(listRes.body.data);
    expect(bills.some((b) => b.bill_number === "BILL-TEST-0001")).toBe(true);

    const getRes = await request(app).get(
      `/api/admin/billing/fetch-bill/${buildAdminEnvelope(admin, { bill_id: bill._id.toString() })}`
    );
    expect(getRes.status).toBe(200);
    const fetchedBill = decryptAdminField(getRes.body.data);
    const payments = decryptAdminField(getRes.body.data1);
    expect(fetchedBill.bill_number).toBe("BILL-TEST-0001");
    expect(fetchedBill.status).toBe("open");
    expect(payments.length).toBe(1);
    expect(payments[0].amount).toBe(100);
  });

  test("manager create bill flow visible in admin billing overview", async () => {
    const admin = await createAdmin();
    const manager = await createManager();
    const table = await createTable();

    const createRes = await request(app).get(
      `/api/manager/billing/create/${buildManagerEnvelope(manager, { order_type: "dine_in", table_id: table._id.toString() })}`
    );
    expect(createRes.status).toBe(200);

    const overviewRes = await request(app).get(
      `/api/admin/billing/billing-data/${buildAdminEnvelope(admin)}`
    );
    expect(overviewRes.status).toBe(200);

    const overview = decryptAdminField(overviewRes.body.data);
    expect(overview.bill_summary.open.count).toBeGreaterThanOrEqual(1);
    expect(overview.alerts.open_bills_today).toBeGreaterThanOrEqual(1);

    const occupiedTable = await Table.findById(table._id);
    expect(occupiedTable.status).toBe("occupied");
    expect(overview.tables.by_status.occupied).toBeGreaterThanOrEqual(1);
  });

  test("inventory-data reflects low stock, movements, and purchase summary", async () => {
    const admin = await createAdmin();
    const manager = await createManager();
    const invCategory = await createInventoryCategory();
    const item = await createInventoryItem(invCategory._id, {
      current_stock: 2,
      low_stock_threshold: 5,
      purchase_price: 50,
    });

    await InventoryLog.create({
      item_id: item._id,
      type: "out",
      quantity: 3,
      resulting_stock: 2,
      performed_by: manager._id,
    });

    await PurchaseEntry.create({
      supplier_name: "Test Supplier",
      item_id: item._id,
      quantity: 10,
      unit_price: 50,
      total_amount: 500,
      purchase_date: new Date(),
      created_by: manager._id,
    });

    const inventoryRes = await request(app).get(
      `/api/admin/billing/inventory-data/${buildAdminEnvelope(admin)}`
    );
    expect(inventoryRes.status).toBe(200);
    expect(inventoryRes.body.success).toBe(true);

    const inventory = decryptAdminField(inventoryRes.body.data);
    expect(inventory.inventory_summary.low_stock_count).toBeGreaterThanOrEqual(1);
    expect(inventory.inventory_summary.total_items).toBeGreaterThanOrEqual(1);
    expect(inventory.stock_status.low_stock).toBeGreaterThanOrEqual(1);
    expect(inventory.movement_summary.out.count).toBeGreaterThanOrEqual(1);
    expect(inventory.purchase_summary.entry_count).toBeGreaterThanOrEqual(1);
    expect(inventory.purchase_summary.total_amount).toBeGreaterThanOrEqual(500);
    expect(inventory.alerts.low_stock_items.length).toBeGreaterThanOrEqual(1);
    expect(inventory.recent_movements.length).toBeGreaterThanOrEqual(1);
    expect(inventory.top_items_by_value.length).toBeGreaterThanOrEqual(1);
    expect(inventory.category_breakdown.some((c) => c.item_count >= 1)).toBe(true);
  });
});
