const winston = require("winston");

const transports = [
  new winston.transports.Console(),
  new winston.transports.File({ filename: "logs/app.log" }),
];

if (process.env.DB_URL) {
  require("winston-mongodb");
  transports.push(
    new winston.transports.MongoDB({
      level: "info",
      db: process.env.DB_URL,
      collection: "logs",
      tryReconnect: true,
      format: winston.format.metadata(),
    })
  );
}

const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message }) => {
      return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
  ),
  transports,
});

module.exports = { logger };
