const request = require("supertest");
const app = require("../../server");
const db = require("../helpers/db");
const { createManager, buildManagerEnvelope, decryptManagerField } = require("../helpers/authHelpers");
const { createInventoryCategory, createInventoryItem } = require("../helpers/fixtures");

beforeAll(async () => { await db.connect(); });
afterAll(async () => { await db.disconnect(); });
afterEach(async () => { await db.clearDatabase(); });

describe("Inventory golden path", () => {
  test("low stock alert fires, stock-in clears it and writes an inventory log", async () => {
    const manager = await createManager();
    const category = await createInventoryCategory();
    const item = await createInventoryItem(category._id, { current_stock: 2, low_stock_threshold: 5 });

    const lowStockRes = await request(app).get(`/api/manager/inventory/low-stock/${buildManagerEnvelope(manager)}`);
    expect(lowStockRes.status).toBe(200);
    let items = decryptManagerField(lowStockRes.body.data);
    expect(items.some((i) => i._id === item._id.toString())).toBe(true);

    const stockInRes = await request(app).get(
      `/api/manager/inventory/stock-in/${buildManagerEnvelope(manager, { item_id: item._id.toString(), quantity: 10, notes: "restock" })}`
    );
    expect(stockInRes.status).toBe(200);
    const stockInResult = decryptManagerField(stockInRes.body.data);
    expect(stockInResult.item.current_stock).toBe(12);
    expect(stockInResult.log.type).toBe("in");

    const lowStockAfterRes = await request(app).get(`/api/manager/inventory/low-stock/${buildManagerEnvelope(manager)}`);
    items = decryptManagerField(lowStockAfterRes.body.data);
    expect(items.some((i) => i._id === item._id.toString())).toBe(false);

    const logsRes = await request(app).get(
      `/api/manager/inventory/logs/${buildManagerEnvelope(manager, { item_id: item._id.toString() })}`
    );
    expect(logsRes.status).toBe(200);
    const logs = decryptManagerField(logsRes.body.data);
    expect(logs.length).toBe(1);
    expect(logs[0].type).toBe("in");
  });
});
