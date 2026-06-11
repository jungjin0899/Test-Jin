require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT) || 3000,
  dbPath: process.env.DB_PATH || './plc_monitor.db',
  pollIntervalMs: parseInt(process.env.POLL_INTERVAL_MS) || 1000,
};
