const Table = require("../../models/Table");
const TaxConfig = require("../../models/TaxConfig");
const PaymentMethod = require("../../models/PaymentMethod");
const MenuCategory = require("../../models/MenuCategory");
const MenuItem = require("../../models/MenuItem");
const InventoryCategory = require("../../models/InventoryCategory");
const InventoryItem = require("../../models/InventoryItem");

let seq = 0;
const next = () => { seq += 1; return seq; };

const createTable = async (overrides = {}) => Table.create({
  floor: "Ground",
  table_number: `T${next()}`,
  seating_capacity: 4,
  status: "available",
  ...overrides,
});

const createTaxConfig = async (overrides = {}) => TaxConfig.create({
  name: "GST",
  percentage: 5,
  active: true,
  ...overrides,
});

const createPaymentMethod = async (overrides = {}) => PaymentMethod.create({
  name: "Cash",
  code: "CASH",
  active: true,
  ...overrides,
});

const createMenuCategory = async (overrides = {}) => MenuCategory.create({
  name: `Category ${next()}`,
  ...overrides,
});

const createMenuItem = async (categoryId, overrides = {}) => MenuItem.create({
  category_id: categoryId,
  name: `Item ${next()}`,
  price: 100,
  is_available: true,
  ...overrides,
});

const createInventoryCategory = async (overrides = {}) => InventoryCategory.create({
  name: `Inventory Category ${next()}`,
  ...overrides,
});

const createInventoryItem = async (categoryId, overrides = {}) => InventoryItem.create({
  category_id: categoryId,
  name: `Ingredient ${next()}`,
  unit: "kg",
  current_stock: 0,
  low_stock_threshold: 5,
  ...overrides,
});

module.exports = {
  createTable, createTaxConfig, createPaymentMethod,
  createMenuCategory, createMenuItem,
  createInventoryCategory, createInventoryItem,
};
