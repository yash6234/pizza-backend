const request = require("supertest");
const app = require("../../server");
const db = require("../helpers/db");
const Table = require("../../models/Table");
const {
  createManager, createAdmin, buildManagerEnvelope, buildAdminEnvelope, decryptManagerField, decryptAdminField,
} = require("../helpers/authHelpers");
const {
  createTable, createTaxConfig, createPaymentMethod, createMenuCategory, createMenuItem,
} = require("../helpers/fixtures");

beforeAll(async () => { await db.connect(); });
afterAll(async () => { await db.disconnect(); });
afterEach(async () => { await db.clearDatabase(); });

describe("Billing golden path", () => {
  test("create bill -> add item -> discount -> tax -> pay -> table freed -> dashboard reflects it", async () => {
    const manager = await createManager();
    const admin = await createAdmin();
    const table = await createTable();
    const category = await createMenuCategory();
    const menuItem = await createMenuItem(category._id, { price: 200 });
    const taxConfig = await createTaxConfig({ percentage: 10 });
    const paymentMethod = await createPaymentMethod();

    const createRes = await request(app).get(
      `/api/manager/billing/create/${buildManagerEnvelope(manager, { order_type: "dine_in", table_id: table._id.toString() })}`
    );
    expect(createRes.status).toBe(200);
    const bill = decryptManagerField(createRes.body.data);
    expect(bill.status).toBe("open");

    const occupiedTable = await Table.findById(table._id);
    expect(occupiedTable.status).toBe("occupied");

    const addItemRes = await request(app).get(
      `/api/manager/billing/item/add/${buildManagerEnvelope(manager, { bill_id: bill._id, menu_item_id: menuItem._id.toString(), quantity: 2 })}`
    );
    expect(addItemRes.status).toBe(200);
    let updatedBill = decryptManagerField(addItemRes.body.data);
    expect(updatedBill.subtotal).toBe(400);

    const discountRes = await request(app).get(
      `/api/manager/billing/discount/${buildManagerEnvelope(manager, { bill_id: bill._id, discount_type: "flat", discount_value: 50 })}`
    );
    expect(discountRes.status).toBe(200);
    updatedBill = decryptManagerField(discountRes.body.data);
    expect(updatedBill.discount_amount).toBe(50);

    const taxRes = await request(app).get(
      `/api/manager/billing/tax/${buildManagerEnvelope(manager, { bill_id: bill._id, tax_config_id: taxConfig._id.toString() })}`
    );
    expect(taxRes.status).toBe(200);
    updatedBill = decryptManagerField(taxRes.body.data);
    expect(updatedBill.tax_amount).toBe(35);
    expect(updatedBill.total_amount).toBe(385);

    const payRes = await request(app).get(
      `/api/manager/billing/payment/${buildManagerEnvelope(manager, { bill_id: bill._id, amount: 385, payment_method_id: paymentMethod._id.toString() })}`
    );
    expect(payRes.status).toBe(200);
    updatedBill = decryptManagerField(payRes.body.data);
    expect(updatedBill.status).toBe("paid");

    const freedTable = await Table.findById(table._id);
    expect(freedTable.status).toBe("available");

    const dashRes = await request(app).get(`/api/admin/dashboard/summary/${buildAdminEnvelope(admin)}`);
    expect(dashRes.status).toBe(200);
    const dashboard = decryptAdminField(dashRes.body.data);
    expect(dashboard.sales_summary.paid_bill_count).toBeGreaterThanOrEqual(1);
    expect(dashboard.sales_summary.total_sales).toBeGreaterThanOrEqual(385);
    expect(dashboard.table_summary.available).toBeGreaterThanOrEqual(1);
  });
});
