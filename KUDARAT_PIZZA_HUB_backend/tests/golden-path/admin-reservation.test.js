const request = require("supertest");
const app = require("../../server");
const db = require("../helpers/db");
const Bill = require("../../models/Bill");
const Table = require("../../models/Table");
const Reservation = require("../../models/Reservation");
const {
  createAdmin, createManager, buildAdminEnvelope, decryptAdminField,
} = require("../helpers/authHelpers");
const { createTable } = require("../helpers/fixtures");
const { toDateStr } = require("../../utils/dateHelpers");

beforeAll(async () => { await db.connect(); });
afterAll(async () => { await db.disconnect(); });
afterEach(async () => { await db.clearDatabase(); });

describe("Admin reservation golden path", () => {
  test("table-data shows available, occupied with pending bill, and reserved tables", async () => {
    const admin = await createAdmin();
    const manager = await createManager();
    const availableTable = await createTable({ floor: "Ground", table_number: "T1", status: "available" });
    const occupiedTable = await createTable({ floor: "Ground", table_number: "T2", status: "occupied" });
    const reservedTable = await createTable({ floor: "First", table_number: "T3", status: "reserved" });

    await Bill.create({
      bill_number: "BILL-RES-0001",
      table_id: occupiedTable._id,
      order_type: "dine_in",
      subtotal: 200,
      total_amount: 200,
      paid_amount: 50,
      status: "open",
      created_by: manager._id,
    });

    const today = toDateStr(new Date());
    await Reservation.create({
      customer_name: "Reserved Guest",
      customer_mobile: "8888888888",
      table_id: reservedTable._id,
      party_size: 4,
      reservation_date: today,
      reservation_time: "20:00",
      status: "confirmed",
      created_by: manager._id,
      created_by_role: "manager",
    });

    const overviewRes = await request(app).get(
      `/api/admin/reservations/table-data/${buildAdminEnvelope(admin)}`
    );
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.success).toBe(true);

    const data = decryptAdminField(overviewRes.body.data);
    expect(data.table_summary.available).toBeGreaterThanOrEqual(1);
    expect(data.table_summary.occupied).toBeGreaterThanOrEqual(1);
    expect(data.table_summary.reserved).toBeGreaterThanOrEqual(1);
    expect(data.pending_bills.length).toBeGreaterThanOrEqual(1);
    expect(data.pending_bills[0].balance_due).toBe(150);
    expect(data.by_floor.some((f) => f.floor === "Ground")).toBe(true);

    const occupiedRow = data.tables.find((t) => t.table_number === "T2");
    expect(occupiedRow.open_bill).not.toBeNull();
    expect(occupiedRow.open_bill.balance_due).toBe(150);

    const floorFilterRes = await request(app).get(
      `/api/admin/reservations/table-data/${buildAdminEnvelope(admin, { floor: "First" })}`
    );
    expect(floorFilterRes.status).toBe(200);
    const floorData = decryptAdminField(floorFilterRes.body.data);
    expect(floorData.tables.every((t) => t.floor === "First")).toBe(true);
  });

  test("admin can check availability and create a table booking", async () => {
    const admin = await createAdmin();
    const table = await createTable({ floor: "Ground", table_number: "T10", seating_capacity: 6, status: "available" });
    const today = toDateStr(new Date());

    const availabilityRes = await request(app).get(
      `/api/admin/reservations/availability/${buildAdminEnvelope(admin, {
        table_id: table._id.toString(),
        reservation_date: today,
        reservation_time: "19:30",
      })}`
    );
    expect(availabilityRes.status).toBe(200);
    const availability = decryptAdminField(availabilityRes.body.data);
    expect(availability.available).toBe(true);
    expect(availability.table.seating_capacity).toBe(6);

    const createRes = await request(app).get(
      `/api/admin/reservations/create/${buildAdminEnvelope(admin, {
        customer_name: "Admin Guest",
        customer_mobile: "7777777777",
        table_id: table._id.toString(),
        reservation_date: today,
        reservation_time: "19:30",
        party_size: 4,
        notes: "Window seat",
      })}`
    );
    expect(createRes.status).toBe(200);
    const reservation = decryptAdminField(createRes.body.data);
    expect(reservation.customer_name).toBe("Admin Guest");
    expect(reservation.party_size).toBe(4);
    expect(reservation.created_by_role).toBe("admin");

    const updatedTable = await Table.findById(table._id);
    expect(updatedTable.status).toBe("reserved");

    const listRes = await request(app).get(
      `/api/admin/reservations/list/${buildAdminEnvelope(admin, { reservation_date: today })}`
    );
    expect(listRes.status).toBe(200);
    const list = decryptAdminField(listRes.body.data);
    expect(list.some((r) => r.customer_name === "Admin Guest")).toBe(true);

    const cancelRes = await request(app).get(
      `/api/admin/reservations/cancel/${buildAdminEnvelope(admin, { reservation_id: reservation._id.toString() })}`
    );
    expect(cancelRes.status).toBe(200);

    const freedTable = await Table.findById(table._id);
    expect(freedTable.status).toBe("available");

    const cancelled = await Reservation.findById(reservation._id);
    expect(cancelled.status).toBe("cancelled");
  });

  test("rejects booking when party_size exceeds seating capacity", async () => {
    const admin = await createAdmin();
    const table = await createTable({ seating_capacity: 2 });
    const today = toDateStr(new Date());

    const createRes = await request(app).get(
      `/api/admin/reservations/create/${buildAdminEnvelope(admin, {
        customer_name: "Too Many",
        customer_mobile: "6666666666",
        table_id: table._id.toString(),
        reservation_date: today,
        reservation_time: "18:00",
        party_size: 5,
      })}`
    );
    expect(createRes.status).toBe(400);
  });
});
