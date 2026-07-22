const { logger } = require("../utils/logger");

const requestLogger = (req, res, next) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    const user = req.auth ? `${req.auth.role}:${req.auth.email}` : "unauthenticated";
    logger.info(
      `API_CALL method=${req.method} path=${req.originalUrl} user=${user} status=${res.statusCode} duration_ms=${durationMs} ip=${req.ip}`
    );
  });

  next();
};

module.exports = { requestLogger };
