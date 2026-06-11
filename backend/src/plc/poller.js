const { getDb } = require('../database/db');
const PLCManager = require('./PLCManager');
const AlarmManager = require('../alarm/AlarmManager');
const config = require('../config');

let timer = null;
let io = null;

function setIO(socketIo) {
  io = socketIo;
}

async function pollOnce() {
  const db = getDb();
  const devices = db.prepare(
    'SELECT * FROM devices WHERE enabled = 1'
  ).all();

  for (const device of devices) {
    const tags = db.prepare(
      'SELECT * FROM tags WHERE device_id = ? AND enabled = 1'
    ).all(device.id);

    const deviceStatus = { id: device.id, name: device.name, connected: false };

    for (const tag of tags) {
      try {
        const result = await PLCManager.readTag(device, tag);
        deviceStatus.connected = true;

        if (result !== null) {
          // Persist to DB (keep last 24h)
          db.prepare(
            `INSERT INTO tag_values (tag_id, value, raw_value, quality, timestamp)
             VALUES (?, ?, ?, 1, datetime('now'))`
          ).run(tag.id, result.value, result.raw);

          // Prune old records
          db.prepare(
            `DELETE FROM tag_values WHERE tag_id = ? AND timestamp < datetime('now', '-24 hours')`
          ).run(tag.id);

          // Emit real-time update
          if (io) {
            io.emit('tag_update', {
              tagId: tag.id,
              deviceId: device.id,
              name: tag.name,
              address: tag.address,
              value: result.value,
              rawValue: result.raw,
              unit: tag.unit,
              quality: 1,
              timestamp: new Date().toISOString(),
            });
          }

          // Check alarms
          AlarmManager.check(tag, result.value, io);
        }
      } catch (err) {
        // Emit quality-bad update
        if (io) {
          io.emit('tag_update', {
            tagId: tag.id,
            deviceId: device.id,
            name: tag.name,
            address: tag.address,
            value: null,
            quality: 0,
            error: err.message,
            timestamp: new Date().toISOString(),
          });
        }
      }
    }

    const status = PLCManager.getStatus(device.id);
    if (io) {
      io.emit('device_status', {
        deviceId: device.id,
        name: device.name,
        connected: status.connected,
        lastError: status.lastError,
      });
    }
  }
}

function start() {
  if (timer) return;
  console.log(`[Poller] Starting with interval ${config.pollIntervalMs}ms`);
  timer = setInterval(async () => {
    try {
      await pollOnce();
    } catch (err) {
      console.error('[Poller] Error:', err.message);
    }
  }, config.pollIntervalMs);
}

function stop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = { start, stop, setIO };
