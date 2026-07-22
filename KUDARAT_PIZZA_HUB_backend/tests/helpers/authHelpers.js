const jwt = require("jsonwebtoken");
const Manager = require("../../models/Manager");
const Admin = require("../../models/Admin");
const { encryptData: encryptManager, decryptData: decryptManager } = require("../../utils/enc_dec_manager");
const { encryptData: encryptAdmin, decryptData: decryptAdmin } = require("../../utils/enc_dec_admin");

let seq = 0;
const next = () => { seq += 1; return seq; };

const createManager = async (overrides = {}) => Manager.create({
  name: "Test Manager",
  mobile_no: `9${String(next()).padStart(9, "0")}`,
  email: `manager${seq}@test.com`,
  password: "Password@123",
  isVerified: true,
  active: true,
  ...overrides,
});

const createAdmin = async (overrides = {}) => Admin.create({
  name: "Test Admin",
  mobile_no: `8${String(next()).padStart(9, "0")}`,
  email: `admin${seq}@test.com`,
  password: "Password@123",
  isVerified: true,
  active: true,
  ...overrides,
});

const buildSessionEnvelope = (encryptFn, user, extraFields = {}) => {
  const token = jwt.sign(
    { id: user._id.toString(), mobile_no: user.mobile_no, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );

  const session = encryptFn({
    token,
    id: user._id.toString(),
    mobile_no: user.mobile_no,
    email: user.email,
  });

  return encodeURIComponent(encryptFn({
    data: session,
    ...extraFields,
  }));
};

const buildManagerEnvelope = (manager, extraFields = {}) =>
  buildSessionEnvelope(encryptManager, manager, extraFields);

const buildAdminEnvelope = (admin, extraFields = {}) =>
  buildSessionEnvelope(encryptAdmin, admin, extraFields);

const decryptManagerField = (cipherText) => decryptManager(cipherText);
const decryptAdminField = (cipherText) => decryptAdmin(cipherText);

module.exports = {
  createManager, createAdmin,
  buildManagerEnvelope, buildAdminEnvelope,
  decryptManagerField, decryptAdminField,
};
