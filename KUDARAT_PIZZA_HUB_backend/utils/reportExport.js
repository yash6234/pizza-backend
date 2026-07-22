const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");

const CONTENT_TYPES = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const normalizeFormat = (raw) => {
  const value = String(raw || "json").toLowerCase().trim();
  if (value === "" || value === "json") return "json";
  if (value === "pdf") return "pdf";
  if (value === "xlsx" || value === "excel") return "xlsx";
  return null;
};

const getByPath = (obj, key) => key.split(".").reduce((acc, part) => (acc === undefined || acc === null ? acc : acc[part]), obj);

const formatValue = (value, format) => {
  if (value === undefined || value === null) return "";
  if (format === "currency") return `${Number(value).toFixed(2)}`;
  if (format === "date") return new Date(value).toLocaleString();
  return String(value);
};

const getColumnValue = (row, column) => {
  const raw = column.get ? column.get(row) : getByPath(row, column.key);
  return formatValue(raw, column.format);
};

const flattenObjectToPairs = (obj) => Object.entries(obj || {}).map(([label, value]) => ({
  label: label.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  value,
}));

const currency = (label, key) => ({ label, value: 0, key, format: "currency" });

// One entry per role+report-type; admin and manager versions of the "same" report
// return differently-shaped payloads, so each needs its own spec.
const REPORT_SPECS = {
  admin_sales: {
    title: "Sales Report",
    buildSummary: (data) => [
      { label: "Total Sales", value: formatValue(data.total_sales, "currency") },
      { label: "Bill Count", value: data.bill_count },
    ],
    buildRows: (data) => data.bills,
    columns: [
      { key: "bill_number", label: "Bill No" },
      { key: "total_amount", label: "Amount", format: "currency" },
      { key: "createdAt", label: "Date", format: "date" },
    ],
  },
  admin_billing: {
    title: "Billing Report",
    buildSummary: (data) => [{ label: "Bill Count", value: data.count }],
    buildRows: (data) => data.bills,
    columns: [
      { key: "bill_number", label: "Bill No" },
      { label: "Table", get: (r) => (r.table_id ? `${r.table_id.floor}/${r.table_id.table_number}` : "") },
      { key: "order_type", label: "Order Type" },
      { key: "subtotal", label: "Subtotal", format: "currency" },
      { key: "discount_amount", label: "Discount", format: "currency" },
      { key: "tax_amount", label: "Tax", format: "currency" },
      { key: "total_amount", label: "Total", format: "currency" },
      { key: "status", label: "Status" },
      { key: "createdAt", label: "Date", format: "date" },
    ],
  },
  admin_inventory: {
    title: "Inventory Report",
    buildSummary: (data) => [
      { label: "Total Items", value: data.total_items },
      { label: "Total Stock Value", value: formatValue(data.total_stock_value, "currency") },
    ],
    buildRows: (data) => data.items,
    columns: [
      { key: "name", label: "Item" },
      { label: "Category", get: (r) => r.category_id?.name || "" },
      { key: "unit", label: "Unit" },
      { key: "current_stock", label: "Current Stock" },
      { key: "purchase_price", label: "Purchase Price", format: "currency" },
      { key: "stock_value", label: "Stock Value", format: "currency" },
    ],
  },
  admin_purchase: {
    title: "Purchase Report",
    buildSummary: (data) => [
      { label: "Total Amount", value: formatValue(data.total_amount, "currency") },
      { label: "Count", value: data.count },
    ],
    buildRows: (data) => data.entries,
    columns: [
      { key: "supplier_name", label: "Supplier" },
      { label: "Item", get: (r) => r.item_id?.name || "" },
      { key: "quantity", label: "Quantity" },
      { key: "unit_price", label: "Unit Price", format: "currency" },
      { key: "total_amount", label: "Total", format: "currency" },
      { key: "purchase_date", label: "Date", format: "date" },
    ],
  },
  admin_expense: {
    title: "Expense Report",
    buildSummary: (data) => [
      { label: "Total Amount", value: formatValue(data.total_amount, "currency") },
      { label: "Count", value: data.count },
    ],
    buildRows: (data) => data.expenses,
    columns: [
      { label: "Category", get: (r) => r.category_id?.name || "" },
      { key: "amount", label: "Amount", format: "currency" },
      { key: "paid_to", label: "Paid To" },
      { key: "expense_date", label: "Date", format: "date" },
    ],
  },
  admin_reservation: {
    title: "Reservation Report",
    buildSummary: (data) => [{ label: "Total", value: data.total }, ...flattenObjectToPairs(data.by_status)],
    buildRows: (data) => data.reservations,
    columns: [
      { key: "customer_name", label: "Customer" },
      { key: "customer_mobile", label: "Mobile" },
      { label: "Table", get: (r) => (r.table_id ? `${r.table_id.floor}/${r.table_id.table_number}` : "") },
      { key: "party_size", label: "Party Size" },
      { key: "reservation_date", label: "Date" },
      { key: "reservation_time", label: "Time" },
      { key: "status", label: "Status" },
    ],
  },
  admin_customer: {
    title: "Customer Report",
    buildSummary: (data) => [{ label: "Active Customers", value: data.active_customers }],
    buildRows: (data) => data.customers,
    columns: [
      { key: "name", label: "Name" },
      { key: "mobile", label: "Mobile" },
      { key: "email", label: "Email" },
      { key: "total_spent", label: "Total Spent", format: "currency" },
    ],
  },
  admin_revenue: {
    title: "Revenue Report",
    buildSummary: (data) => [
      { label: "Gross Revenue", value: formatValue(data.gross_revenue, "currency") },
      { label: "Net Revenue", value: formatValue(data.net_revenue, "currency") },
      { label: "Total Tax Collected", value: formatValue(data.total_tax_collected, "currency") },
      { label: "Total Discount Given", value: formatValue(data.total_discount_given, "currency") },
    ],
    buildRows: () => undefined,
    columns: [],
  },
  admin_profit_loss: {
    title: "Profit & Loss Report",
    buildSummary: (data) => [
      { label: "Revenue", value: formatValue(data.revenue, "currency") },
      { label: "Purchase Cost", value: formatValue(data.purchase_cost, "currency") },
      { label: "Expense Cost", value: formatValue(data.expense_cost, "currency") },
      { label: "Profit / Loss", value: formatValue(data.profit_or_loss, "currency") },
    ],
    buildRows: () => undefined,
    columns: [],
  },
  admin_date_wise: {
    title: "Date-wise Summary",
    buildSummary: () => [],
    buildRows: (data) => data.daily,
    columns: [
      { key: "date", label: "Date" },
      { key: "total_sales", label: "Total Sales", format: "currency" },
      { key: "bill_count", label: "Bill Count" },
    ],
  },
  manager_sales: {
    title: "Sales Report",
    buildSummary: (data) => [
      { label: "Total Sales", value: formatValue(data.total_sales, "currency") },
      { label: "Bill Count", value: data.bill_count },
    ],
    buildRows: () => undefined,
    columns: [],
  },
  manager_billing: {
    title: "Billing Report",
    buildSummary: (data) => [{ label: "Bill Count", value: data.count }],
    buildRows: (data) => data.bills,
    columns: [
      { key: "bill_number", label: "Bill No" },
      { label: "Table", get: (r) => (r.table_id ? `${r.table_id.floor}/${r.table_id.table_number}` : "") },
      { key: "order_type", label: "Order Type" },
      { key: "subtotal", label: "Subtotal", format: "currency" },
      { key: "discount_amount", label: "Discount", format: "currency" },
      { key: "tax_amount", label: "Tax", format: "currency" },
      { key: "total_amount", label: "Total", format: "currency" },
      { key: "status", label: "Status" },
      { key: "createdAt", label: "Date", format: "date" },
    ],
  },
  manager_inventory: {
    title: "Inventory Report",
    buildSummary: (data) => [{ label: "Total Items", value: data.total_items }],
    buildRows: (data) => data.items,
    columns: [
      { key: "name", label: "Item" },
      { label: "Category", get: (r) => r.category_id?.name || "" },
      { key: "unit", label: "Unit" },
      { key: "current_stock", label: "Current Stock" },
      { key: "purchase_price", label: "Purchase Price", format: "currency" },
    ],
  },
  manager_purchase: {
    title: "Purchase Report",
    buildSummary: (data) => [
      { label: "Total Amount", value: formatValue(data.total_amount, "currency") },
      { label: "Count", value: data.count },
    ],
    buildRows: (data) => data.entries,
    columns: [
      { key: "supplier_name", label: "Supplier" },
      { label: "Item", get: (r) => r.item_id?.name || "" },
      { key: "quantity", label: "Quantity" },
      { key: "unit_price", label: "Unit Price", format: "currency" },
      { key: "total_amount", label: "Total", format: "currency" },
      { key: "purchase_date", label: "Date", format: "date" },
    ],
  },
  manager_reservation: {
    title: "Reservation Report",
    buildSummary: (data) => [{ label: "Total", value: data.total }, ...flattenObjectToPairs(data.by_status)],
    buildRows: (data) => data.reservations,
    columns: [
      { key: "customer_name", label: "Customer" },
      { key: "customer_mobile", label: "Mobile" },
      { label: "Table", get: (r) => (r.table_id ? `${r.table_id.floor}/${r.table_id.table_number}` : "") },
      { key: "party_size", label: "Party Size" },
      { key: "reservation_date", label: "Date" },
      { key: "reservation_time", label: "Time" },
      { key: "status", label: "Status" },
    ],
  },
};

const buildFilename = ({ specKey, format, range }) => {
  const from = range?.from ? new Date(range.from).toISOString().slice(0, 10) : "all";
  const to = range?.to ? new Date(range.to).toISOString().slice(0, 10) : "all";
  return `${specKey}_${from}_to_${to}.${format}`;
};

const buildPdfBuffer = ({ title, range, summary, columns, rows }) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ margin: 40, size: "A4" });
  const chunks = [];
  doc.on("data", (chunk) => chunks.push(chunk));
  doc.on("end", () => resolve(Buffer.concat(chunks)));
  doc.on("error", reject);

  doc.fontSize(16).text(title, { align: "center" });
  if (range?.from && range?.to) {
    doc.fontSize(10).fillColor("#555").text(
      `${new Date(range.from).toLocaleDateString()} - ${new Date(range.to).toLocaleDateString()}`,
      { align: "center" }
    );
  }
  doc.moveDown();

  doc.fillColor("#000").fontSize(11);
  summary.forEach((item) => {
    doc.text(`${item.label}: ${item.value}`);
  });
  doc.moveDown();

  if (rows && rows.length && columns.length) {
    const startX = doc.page.margins.left;
    const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colWidth = usableWidth / columns.length;
    const rowHeight = 20;

    const drawHeader = (y) => {
      doc.fontSize(9).font("Helvetica-Bold");
      columns.forEach((col, i) => {
        doc.text(col.label, startX + i * colWidth, y, { width: colWidth, ellipsis: true });
      });
      doc.font("Helvetica");
      return y + rowHeight;
    };

    let y = drawHeader(doc.y);

    rows.forEach((row) => {
      if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = drawHeader(doc.page.margins.top);
      }
      doc.fontSize(9);
      columns.forEach((col, i) => {
        doc.text(getColumnValue(row, col), startX + i * colWidth, y, { width: colWidth, ellipsis: true });
      });
      y += rowHeight;
    });
  } else if (rows && !rows.length) {
    doc.fontSize(10).fillColor("#777").text("No records found for this range.");
  }

  doc.end();
});

const buildXlsxBuffer = async ({ title, range, summary, columns, rows }) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(title.slice(0, 31));

  sheet.addRow([title]);
  if (range?.from && range?.to) {
    sheet.addRow([`${new Date(range.from).toLocaleDateString()} - ${new Date(range.to).toLocaleDateString()}`]);
  }
  sheet.addRow([]);

  summary.forEach((item) => sheet.addRow([item.label, item.value]));
  sheet.addRow([]);

  if (columns.length) {
    const headerRow = sheet.addRow(columns.map((c) => c.label));
    headerRow.font = { bold: true };

    (rows || []).forEach((row) => {
      sheet.addRow(columns.map((col) => (col.get ? col.get(row) : getByPath(row, col.key))));
    });

    sheet.columns.forEach((col) => { col.width = 18; });
  }

  return workbook.xlsx.writeBuffer();
};

const renderReport = async ({ specKey, format, data, range }) => {
  const spec = REPORT_SPECS[specKey];
  if (!spec) throw new Error(`Unknown report spec: ${specKey}`);

  const summary = spec.buildSummary(data) || [];
  const rows = spec.buildRows ? spec.buildRows(data) : undefined;
  const columns = spec.columns || [];

  if (format === "pdf") {
    return buildPdfBuffer({ title: spec.title, range, summary, columns, rows });
  }
  return buildXlsxBuffer({ title: spec.title, range, summary, columns, rows });
};

module.exports = {
  normalizeFormat,
  CONTENT_TYPES,
  renderReport,
  buildFilename,
  REPORT_SPECS,
};
