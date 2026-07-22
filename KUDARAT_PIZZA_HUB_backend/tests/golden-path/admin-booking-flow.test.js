const request = require("supertest");
const app = require("../../server");
const db = require("../helpers/db");
const Table = require("../../models/Table");
const Reservation = require("../../models/Reservation");
const {
  createAdmin, buildAdminEnvelope, decryptAdminField,
} = require("../helpers/authHelpers");
const { createTable, createMenuCategory, createMenuItem } = require("../helpers/fixtures");
const { toDateStr } = require("../../utils/dateHelpers");

beforeAll(async () => { await db.connect(); });
afterAll(async () => { await db.disconnect(); });
afterEach(async () => { await db.clearDatabase(); });

describe("Admin booking flow", () => {
  test("book table with person -> start bill -> add items -> fetch booking detail", async () => {
    const admin = await createAdmin();
    const table = await createTable({ floor: "Ground", table_number: "T20", seating_capacity: 6, status: "available" });
    const category = await createMenuCategory();
    const menuItem = await createMenuItem(category._id, { name: "Margherita", price: 250 });
    const today = toDateStr(new Date());

    const createRes = await request(app).get(
      `/api/admin/reservations/create/${buildAdminEnvelope(admin, {
        customer_name: "Kalpesh Patel",
        customer_mobile: "9876543210",
        table_id: table._id.toString(),
        reservation_date: today,
        reservation_time: "19:30",
        party_size: 4,
        notes: "Window seat",
      })}`
    );
    expect(createRes.status).toBe(200);
    const reservation = decryptAdminField(createRes.body.data);
    expect(reservation.customer_name).toBe("Kalpesh Patel");
    expect(reservation.party_size).toBe(4);

    const reservedTable = await Table.findById(table._id);
    expect(reservedTable.status).toBe("reserved");

    const billRes = await request(app).get(
      `/api/admin/billing/create/${buildAdminEnvelope(admin, {
        order_type: "dine_in",
        table_id: table._id.toString(),
        reservation_id: reservation._id.toString(),
      })}`
    );
    expect(billRes.status).toBe(200);
    const bill = decryptAdminField(billRes.body.data);
    expect(bill.status).toBe("open");
    expect(bill.created_by_role).toBe("admin");

    const seatedReservation = await Reservation.findById(reservation._id);
    expect(seatedReservation.status).toBe("seated");
    expect(String(seatedReservation.bill_id)).toBe(String(bill._id));

    const occupiedTable = await Table.findById(table._id);
    expect(occupiedTable.status).toBe("occupied");

    const addItemRes = await request(app).get(
      `/api/admin/billing/item/add/${buildAdminEnvelope(admin, {
        bill_id: bill._id.toString(),
        menu_item_id: menuItem._id.toString(),
        quantity: 2,
      })}`
    );
    expect(addItemRes.status).toBe(200);
    const updatedBill = decryptAdminField(addItemRes.body.data);
    expect(updatedBill.subtotal).toBe(500);
    expect(updatedBill.items).toHaveLength(1);

    const fetchRes = await request(app).get(
      `/api/admin/reservations/fetch/${buildAdminEnvelope(admin, {
        reservation_id: reservation._id.toString(),
      })}`
    );
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.body.success).toBe(true);

    const detail = decryptAdminField(fetchRes.body.data);
    expect(detail.reservation.customer_name).toBe("Kalpesh Patel");
    expect(detail.reservation.customer_mobile).toBe("9876543210");
    expect(detail.reservation.party_size).toBe(4);
    expect(detail.table.table_number).toBe("T20");
    expect(detail.bill.items_count).toBe(1);
    expect(detail.bill.subtotal).toBe(500);
    expect(detail.actions.can_add_items).toBe(true);
    expect(detail.actions.can_start_bill).toBe(false);

    const tableDataRes = await request(app).get(
      `/api/admin/reservations/table-data/${buildAdminEnvelope(admin, { reservation_date: today })}`
    );
    expect(tableDataRes.status).toBe(200);
    const tableData = decryptAdminField(tableDataRes.body.data);
    const row = tableData.tables.find((t) => t.table_number === "T20");
    expect(row.reservation._id).toBeDefined();
    expect(row.reservation.can_add_items).toBe(true);
    expect(row.open_bill.items_count).toBe(1);
    expect(row.open_bill.items[0].name).toBe("Margherita");
  });

  test("rejects bill create when table already has open bill", async () => {
    const admin = await createAdmin();
    const table = await createTable({ status: "available" });
    const today = toDateStr(new Date());

    const createRes = await request(app).get(
      `/api/admin/reservations/create/${buildAdminEnvelope(admin, {
        customer_name: "Guest One",
        customer_mobile: "9000000001",
        table_id: table._id.toString(),
        reservation_date: today,
        reservation_time: "18:00",
        party_size: 2,
      })}`
    );
    const reservation = decryptAdminField(createRes.body.data);

    const firstBillRes = await request(app).get(
      `/api/admin/billing/create/${buildAdminEnvelope(admin, {
        table_id: table._id.toString(),
        reservation_id: reservation._id.toString(),
      })}`
    );
    expect(firstBillRes.status).toBe(200);

    const secondBillRes = await request(app).get(
      `/api/admin/billing/create/${buildAdminEnvelope(admin, {
        table_id: table._id.toString(),
      })}`
    );
    expect(secondBillRes.status).toBe(409);
  });
});
