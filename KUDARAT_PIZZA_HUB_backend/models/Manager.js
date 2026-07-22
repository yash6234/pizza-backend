const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const managerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  mobile_no: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  date_of_birth: { type: Date },
  gender: { type: String, enum: ["male", "female", "other"] },
  password: { type: String, required: true },
  otp: { type: String },
  otpExpires: { type: Date },
  otpSendCount: { type: Number, default: 0 },
  otpFailedAttempts: { type: Number, default: 0 },
  otpSendCountDate: { type: String, default: "" },
  isVerified: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  delete: { type: Boolean, default: false },
  photo: { type: String },
  role_id: { type: mongoose.Schema.Types.ObjectId, ref: "Role" },
  permissions: { type: [String], default: [] },
}, { timestamps: true });

managerSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

const Manager = mongoose.models.Manager || mongoose.model("Manager", managerSchema);

module.exports = Manager;
