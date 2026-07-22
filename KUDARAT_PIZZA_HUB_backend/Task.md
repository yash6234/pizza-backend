# Kudarat Unlimited Pizza Hub — Backend Task Tracker

Source of truth: `KUDARAT_PIZZA_HUB_INTERNAL_SOFTWARE_REQUIRMENT.pdf` (Nuvion Technologies, v1.0). Section references (`§`) point back to that document.

Structure/conventions follow `GSA_sa_management-main` (adminRoutes/adminControllers/managerRoutes/managerControllers/middlewares/models/utils split, encrypted-`:data`-param GET requests, AES payload envelopes per role, JWT auth, soft-delete `active`/`delete` + `{timestamps:true}` Mongoose models, Winston logging). See that project for reference patterns.

Roles: **Admin** (full access) and **Manager** (operational, permission-based extras). **Customer** is the public website — no login, no backend role.

---

## ✅ Done

### Admin — Auth (§4.1)
- [x] Project skeleton (server.js, package.json, .env.example, folder structure)
- [x] `models/Admin.js`
- [x] `utils/enc_dec_admin.js`, `utils/logger.js`, `utils/otpService.js`
- [x] `middlewares/adminValidation.js` (`validateAdminRequest`), `middlewares/requestLogger.js` (global API-call logging, §2.9)
- [x] Login (`GET /api/admin/auth/login/:data`) — credentials → OTP emailed
- [x] Verify OTP (`GET /api/admin/auth/verify/:data`) — OTP → JWT + encrypted token
- [x] Logout (`GET /api/admin/auth/logout/:data`) — audited session end
- [x] Update Profile: View / Edit (with photo upload) / Change Password (`/api/admin/profile/...`)
- [x] Default Admin auto-seeded on first boot from `SEED_ADMIN_*` env vars

### Manager — Auth (§3.3, §4.1)
- [x] `utils/enc_dec_manager.js` (`ENCRYPTION_SECRET_MANAGER`)
- [x] `middlewares/managerValidation.js` (`validateManagerRequest`)
- [x] `managerControllers/authController.js`, `managerRoutes/authRoutes.js`, mounted at `/api/manager/auth`
- [x] Login (`GET /api/manager/auth/login/:data`) — credentials → OTP emailed
- [x] Verify OTP (`GET /api/manager/auth/verify/:data`) — OTP → JWT + encrypted token
- [x] Logout (`GET /api/manager/auth/logout/:data`) — audited session end

### Admin — Masters (§4.3)
- [x] Restaurant Master: `models/Restaurant.js` (singleton), `adminControllers/restaurantController.js`, `adminRoutes/restaurantRoutes.js` at `/api/admin/masters/restaurant` (view/edit with logo upload)
- [x] Menu Master: `models/MenuCategory.js`, `models/MenuItem.js`, `adminControllers/menuController.js`, `adminRoutes/menuRoutes.js` at `/api/admin/masters/menu` (category + item CRUD, image upload, variants)
- [x] Inventory Master: `models/InventoryCategory.js`, `models/InventoryItem.js`, `adminControllers/inventoryMasterController.js`, `adminRoutes/inventoryMasterRoutes.js` at `/api/admin/masters/inventory`
- [x] Infrastructure Master: `models/Table.js`, `adminControllers/tableMasterController.js`, `adminRoutes/tableMasterRoutes.js` at `/api/admin/masters/tables` (floor/table/seating CRUD)
- [x] Accounts Master: `models/PaymentMethod.js`, `models/TaxConfig.js`, `models/ExpenseCategory.js`, `models/IncomeCategory.js`, `adminControllers/accountsMasterController.js`, `adminRoutes/accountsMasterRoutes.js` at `/api/admin/masters/accounts`
- [x] User Master: `models/Role.js`, `role_id` added to `models/Manager.js`, `adminControllers/managerMasterController.js` (Role CRUD + Manager CRUD/permissions/status), `adminRoutes/managerMasterRoutes.js` at `/api/admin/masters/users`
- [x] Website Configuration: `models/Website.js` (social links, SEO, theme, about-us, hero copy; contact/hours live on Restaurant Master), `adminControllers/websiteConfigController.js`, `adminRoutes/websiteConfigRoutes.js` at `/api/admin/masters/website`

### Manager — Permission system & operational modules
- [x] Permission system: `middlewares/checkPermission.js` (`requirePermission`, gates Website CMS per §3.5; core operational modules ungated for any active Manager)
- [x] Table Management: `managerControllers/tableController.js`, `managerRoutes/tableRoutes.js` at `/api/manager/tables` (list/assign/clear/reserve, reuses `models/Table.js`)
- [x] Reservation Management: `models/Reservation.js`, `managerControllers/reservationController.js`, `managerRoutes/reservationRoutes.js` at `/api/manager/reservations` (availability check, create, cancel, history)
- [x] POS Billing: `models/Bill.js` (embedded items), `models/Payment.js`, `managerControllers/billingController.js`, `managerRoutes/billingRoutes.js` at `/api/manager/billing` (create/item CRUD/discount/tax/notes/payment/cancel/history)
- [x] Inventory Management: `models/InventoryLog.js`, `managerControllers/inventoryController.js`, `managerRoutes/inventoryRoutes.js` at `/api/manager/inventory` (stock in/out/adjustment/consumption, history, low-stock alerts)
- [x] Purchase Management: `models/PurchaseEntry.js`, `managerControllers/purchaseController.js`, `managerRoutes/purchaseRoutes.js` at `/api/manager/purchases` (entry with stock-in linkage, history, summary)
- [x] Expense Management: `models/Expense.js`, `managerControllers/expenseController.js`, `managerRoutes/expenseRoutes.js` at `/api/manager/expenses` (entry, history, summary by category)
- [x] Customer Management: `models/Customer.js`, `managerControllers/customerController.js`, `managerRoutes/customerRoutes.js` at `/api/manager/customers` (records, billing history, stats)

### Admin — Dashboard, Reports, CMS, Settings, Audit Logs
- [x] Dashboard: `adminControllers/dashboardController.js`, `adminRoutes/dashboardRoutes.js` at `/api/admin/dashboard` (GSA-style `GET /dashboard-data/:data` — sales/revenue/bill/inventory/reservation/low-stock/table summaries, finance analytics, charts, alerts, recent activity; optional `from_date`/`to_date` in encrypted payload)
- [x] Billing (read-only overview, §4.4): `adminControllers/billingController.js`, `adminRoutes/billingRoutes.js` at `/api/admin/billing` — GSA aggregation pattern for live POS monitoring (not write APIs). Endpoints: `GET /billing-data/:data` (open/paid bill amounts, pending collection, payment breakdown, occupied tables with balance due, reservation pending status, inventory low-stock alerts, finance context, alerts, recent open bills), `GET /inventory-data/:data` (inventory summary, stock status, category breakdown, movement/purchase summaries, alerts, recent movements, top items by value), `GET /list/:data` (filtered bill history), `GET /fetch-bill/:data` (bill + payments). Shared date helpers in `utils/dateHelpers.js`.
- [x] Reservation Management (§4.5): `adminControllers/reservationController.js`, `adminRoutes/reservationRoutes.js` at `/api/admin/reservations` — Admin can book/cancel/list tables (floor, table, date, time, party_size). GSA overview: `GET /table-data/:data` (table summary, by-floor breakdown, tables with open-bill/reservation context, pending bills to pay, reservation summary, upcoming list; filters: `floor`, `status`, `reservation_date`). Write: `GET /availability/:data`, `GET /create/:data`, `GET /cancel/:data`, `GET /list/:data`. `Reservation.created_by_role` tracks admin vs manager creator.
- [x] Reports & Analytics: `adminControllers/reportsController.js`, `adminRoutes/reportRoutes.js` at `/api/admin/reports` (sales, billing, inventory, purchase, expense, reservation, customer, revenue, profit & loss, date-wise; each accepts `format: json|pdf|xlsx` in the encrypted payload — PDF/Excel export via `utils/reportExport.js`, `pdfkit` + `exceljs`, one shared `REPORT_SPECS` table reused by both Admin's 10 report types and Manager's 5)
- [x] Website CMS: `models/Gallery.js`, `models/Offer.js`, `adminControllers/websiteCmsController.js`, `adminRoutes/websiteCmsRoutes.js` at `/api/admin/cms` (gallery + offers/banners CRUD; about-us/business-hours/social-links/contact via Website & Restaurant Masters)
- [x] Settings: `models/Settings.js` (singleton), `adminControllers/settingsController.js`, `adminRoutes/settingRoutes.js` at `/api/admin/settings`
- [x] Audit Logs: `models/AuditLog.js` (schema-less view over the existing Winston `logs` collection), `adminControllers/auditLogController.js`, `adminRoutes/auditLogRoutes.js` at `/api/admin/audit-logs` (filter by level/keyword/audit-only/date range, paginated)

### Manager — Reports, Website CMS (permission-based)
- [x] Reports (limited): `managerControllers/reportsController.js`, `managerRoutes/reportRoutes.js` at `/api/manager/reports` (sales, billing, inventory, purchase, reservation — excludes P&L/revenue/customer-spend, which stay Admin-only)
- [x] Website CMS (permission-based): `managerControllers/websiteCmsController.js`, `managerRoutes/websiteCmsRoutes.js` at `/api/manager/cms` (gallery + offers add/list, gated by `checkPermission.requirePermission(user, MODULES.WEBSITE_CMS)`)
- [x] Dashboard: `managerControllers/dashboardController.js`, `managerRoutes/dashboardRoutes.js` at `/api/manager/dashboard` (today + date-range summary; matches §3.5 permission matrix giving Manager full, non-"Limited" Dashboard access — closed a gap found when cross-checking the spec PDF directly, since only Admin had a dashboard route before)
- [x] Menu Management: `managerControllers/menuController.js`, `managerRoutes/menuRoutes.js` at `/api/manager/menu` (category + item CRUD, image upload, variants — mirrors Admin's Menu Master, reusing `models/MenuCategory.js`/`models/MenuItem.js`; §3.5 permission matrix gives Manager the same ✓ as Admin here, unlike Reports which is explicitly "Limited")

### Customer Website (public, no auth)
- [x] `commonControllers/publicController.js`, `commonRoutes/publicRoutes.js` at `/api/public` — Home, About, Menu, Gallery, Offers, Contact (plain JSON, no encryption/session, reads Restaurant/Website/MenuCategory/MenuItem/Gallery/Offer)
- [x] Google Maps embed link — served as `google_maps_link` field in `/api/public/contact` from Restaurant Master; embedding it is frontend-only, nothing further needed backend-side

### Cross-cutting / Infrastructure
- [x] All DB collections modeled: `Role`, `Restaurant`, `MenuCategory`, `MenuItem`, `Table`, `Reservation`, `Bill` (items embedded), `Payment`, `InventoryCategory`, `InventoryItem`, `InventoryLog`, `PurchaseEntry`, `Expense`, `Customer`, `Website`, `Gallery`, `Offer`, `Settings`, `AuditLog` (view over `logs`)
- [x] Admin/Manager collection split: kept as separate `Admin`/`Manager` collections (current approach) rather than unifying into one `Users` collection — matches what was already running in production auth; revisit only if the client explicitly asks for unified user management
- [x] Structured `AUDIT_EVENT` logging swept across all controllers: Bill Created/Updated (item/discount/tax/note/payment)/Deleted(cancelled), Inventory Updated (stock in/out/adjustment/consumption/purchase), Reservation Created/Cancelled, Website Updated (config + CMS), Master Updated (all 7 masters + settings). System Errors are already captured by the existing `logger.error(...)` calls in every controller's catch block (filterable via `/api/admin/audit-logs` with `level=error`) — no separate event needed.
- [x] Image storage: confirmed local disk (`uploads/<module>/...`), consistent across all new upload-handling controllers (logo, menu, gallery, offers) — matches GSA and the existing profile-photo pattern
- [x] Compound indexes added based on actual query shapes in reports/dashboard/billing/inventory controllers: `Bill` (`delete+status+createdAt`, `delete+createdAt`), `InventoryLog` (`item_id+delete+createdAt`, `delete+createdAt` — had none before), `PurchaseEntry` (`delete+purchase_date`, `item_id+purchase_date`), `Expense` (`delete+expense_date`, `category_id+expense_date`), `Reservation` (`table_id+reservation_date+reservation_time` — the availability conflict-check query — and `delete+createdAt`)
- [x] All routes stay defined in `server.js` (per instruction) — it exports the Express `app` unconditionally, and only calls `mongoose.connect(...)`/`app.listen(...)` when run directly (`require.main === module`), so `require("./server")` in tests gets the app without a live DB connection or open port
- [x] `requestLogger` now records the authenticated user (`req.auth` set by `validateAdminRequest`/`validateManagerRequest` on success) alongside method/path/status/duration/ip, per §2.9's "every API call must be logged" with the user identified — previously only method/path/status/duration/ip were captured

---

## ✅ Done (this pass — closed the prior Follow-ups + gaps found against the spec PDF directly)

- [x] **PDF/Excel report export** (§4.10): `utils/reportExport.js` (new) + `pdfkit`/`exceljs` dependencies. Every report route now accepts `format: json|pdf|xlsx` inside the encrypted payload — `json` is byte-identical to the old behavior, `pdf`/`xlsx` bypass the AES-JSON envelope and stream a file with `Content-Type`/`Content-Disposition` headers instead. One shared `REPORT_SPECS` table (15 entries — Admin's 10 + Manager's 5, since the two roles' "same" report returns differently-shaped data) drives rendering; none of the 15 existing report handler bodies were touched.
- [x] **Compound indexes**: added based on the real query shapes in `reportsController.js`/`dashboardController.js`/`billingController.js`/`inventoryController.js`/`purchaseController.js`/`expenseController.js`/`reservationController.js` — see the Cross-cutting section above for the exact index list.
- [x] **End-to-end test harness**: `server.js` guards its `mongoose.connect(...)`/`app.listen(...)` behind `require.main === module` so tests can `require("./server")` and get the Express app without a live DB connection or open port (all routes still live directly in `server.js`); added `jest`, `supertest`, `mongodb-memory-server` and golden-path suites (`tests/golden-path/billing-flow.test.js`, `inventory-flow.test.js`, `admin-billing-overview.test.js`) covering create bill → add item → discount → tax → pay → table freed → dashboard reflects it, low-stock alert fires → stock-in clears it → `InventoryLog` written, and admin billing overview/list/get with open bills, partial payments, reservations, and low-stock alerts. **Caveat**: `mongodb-memory-server`'s ephemeral `mongod` binary download stalled partway through in this sandbox (network egress didn't sustain the transfer), so `npm test` could not be run to a green result here. The test/helper files are syntax-checked and the report-export logic (which needs no DB) was exercised directly against sample data for all 15 report types — but the Mongo-backed golden-path assertions themselves are unverified pending a run in an environment with normal network access (a real machine or CI).

## ✅ Done (this pass — closed the Infrastructure Master gap found against the spec PDF directly)

- [x] **Floor Master** (§4.3 Infrastructure Master): `models/Floor.js`, `adminControllers/floorMasterController.js`, `adminRoutes/floorRoutes.js` at `/api/admin/masters/floors` (add/edit/remove/list, unique `name`, `display_order`) — previously `floor` was only a freeform string on `Table`, not an independently managed master list.
- [x] **Seating Master** (§4.3 Infrastructure Master): `models/SeatingType.js`, `adminControllers/seatingMasterController.js`, `adminRoutes/seatingRoutes.js` at `/api/admin/masters/seating` (add/edit/remove/list, unique `name`, `display_order`) — previously only `seating_capacity` (a number) existed on `Table`, with no managed list of seating types (e.g. Booth/Standard/Outdoor/Bar). "Status" (the fourth Infrastructure Master item in the PDF) is already covered by the existing `Table.status` enum (available/occupied/reserved) — no separate master needed.
- [x] Both new masters sit directly under `/api/admin/masters/*`, matching the flat sibling pattern of `restaurant`/`menu`/`inventory`/`tables`/`accounts`/`users`/`website`. They follow the existing `InventoryCategory`-style CRUD pattern exactly (`validateAdminRequest` guard, `encryptData` response envelope, soft-delete `active/delete`, `AUDIT_EVENT: Master Updated` logging) and are Admin-only, matching §3.5's permission matrix (Master Management = Admin only). No existing file's logic was changed — `models/Table.js`, `adminControllers/tableMasterController.js`, and `adminRoutes/tableMasterRoutes.js` are untouched; `server.js` only gained two new additive mount lines alongside the existing `/api/admin/masters/tables` one.

## ⬜ Follow-ups (not blocking)

- [ ] **Run `npm test` in a normal network environment** to confirm the golden-path suites actually pass — see caveat above. If `mongodb-memory-server`'s download is unreliable in the target CI, consider pointing `MONGOMS_DOWNLOAD_URL`/`MONGOMS_SYSTEM_BINARY` at a pre-cached binary or a real MongoDB service instead.
- [ ] Consider whether `Table.floor` / `Table.seating_capacity` should eventually reference the new `Floor`/`SeatingType` masters by id (e.g. `floor_id`, `seating_type_id`) for stricter data integrity — left as freeform for now since the instruction was to add the missing masters without touching the existing Table model/controller/routes.
