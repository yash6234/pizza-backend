const winston = require("winston");
require("winston-mongodb");

const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message }) => {
      return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: "logs/app.log" }),
    new winston.transports.MongoDB({
      level: "info",
      db: process.env.DB_URL,
      collection: "logs",
      tryReconnect: true,
      format: winston.format.metadata(),
    }),
  ],
});

module.exports = { logger };
