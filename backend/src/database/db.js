const Database = require('better-sqlite3');
const config = require('../config');

let db;

function getDb() {
  if (!db) {
    db = new Database(config.dbPath);
    db.pragma('journal_mode = WAL');
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('mitsubishi_q', 'mitsubishi_fx5', 'ls_xgt')),
      host TEXT NOT NULL,
      port INTEGER NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      data_type TEXT NOT NULL DEFAULT 'WORD',
      scale REAL NOT NULL DEFAULT 1.0,
      offset REAL NOT NULL DEFAULT 0.0,
      unit TEXT,
      description TEXT,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS tag_values (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      value REAL,
      raw_value INTEGER,
      quality INTEGER NOT NULL DEFAULT 0,
      timestamp TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_tag_values_tag_id_ts ON tag_values(tag_id, timestamp DESC);

    CREATE TABLE IF NOT EXISTS alarm_definitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      condition TEXT NOT NULL CHECK(condition IN ('>', '<', '>=', '<=', '=', '!=')),
      threshold REAL NOT NULL,
      severity TEXT NOT NULL DEFAULT 'WARNING' CHECK(severity IN ('INFO', 'WARNING', 'CRITICAL')),
      message TEXT,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS alarm_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alarm_def_id INTEGER NOT NULL REFERENCES alarm_definitions(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL,
      value REAL,
      active INTEGER NOT NULL DEFAULT 1,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      ack_by TEXT,
      triggered_at TEXT NOT NULL DEFAULT (datetime('now')),
      cleared_at TEXT,
      ack_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_alarm_events_active ON alarm_events(active, acknowledged);
  `);
}

module.exports = { getDb };
