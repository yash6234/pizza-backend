const fs = require("fs");
const path = require("path");

const configPath = path.join(__dirname, "mongo-config.json");
const { uri } = JSON.parse(fs.readFileSync(configPath, "utf-8"));

process.env.DB_URL = uri;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret";
process.env.JWT_EXPIRE = "1d";
process.env.ENCRYPTION_SECRET_ADMIN = "test_admin_secret";
process.env.ENCRYPTION_SECRET_MANAGER = "test_manager_secret";
process.env.ENCRYPTION_SECRET_USER = "test_user_secret";
