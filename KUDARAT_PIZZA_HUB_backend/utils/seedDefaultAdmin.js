const Admin = require("../models/Admin");
const { logger } = require("./logger");

const seedDefaultAdmin = async () => {
  try {
    const email = process.env.SEED_ADMIN_EMAIL || "admin@kudaratpizzahub.com";

    const adminExists = await Admin.findOne({ email, delete: false });
    if (adminExists) {
      logger.info("Default Admin already exists");
      return;
    }

    await Admin.create({
      name: process.env.SEED_ADMIN_NAME || "Restaurant Admin",
      mobile_no: process.env.SEED_ADMIN_MOBILE || "9999999999",
      email,
      password: process.env.SEED_ADMIN_PASSWORD || "Admin@123",
      isVerified: true,
      active: true,
    });

    logger.info("Default Admin created");
  } catch (error) {
    logger.error(`Default Admin seed error: ${error.message}`);
  }
};

module.exports = { seedDefaultAdmin };
