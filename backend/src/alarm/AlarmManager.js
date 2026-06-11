const { getDb } = require('../database/db');

// activeAlarms: alarmDefId -> eventId
const activeAlarms = new Map();

function evaluate(condition, value, threshold) {
  switch (condition) {
    case '>':  return value > threshold;
    case '<':  return value < threshold;
    case '>=': return value >= threshold;
    case '<=': return value <= threshold;
    case '=':  return value === threshold;
    case '!=': return value !== threshold;
    default: return false;
  }
}

function check(tag, value, io) {
  const db = getDb();
  const defs = db.prepare(
    'SELECT * FROM alarm_definitions WHERE tag_id = ? AND enabled = 1'
  ).all(tag.id);

  for (const def of defs) {
    const triggered = evaluate(def.condition, value, def.threshold);
    const alreadyActive = activeAlarms.has(def.id);

    if (triggered && !alreadyActive) {
      // New alarm
      const result = db.prepare(
        `INSERT INTO alarm_events (alarm_def_id, tag_id, value, active, triggered_at)
         VALUES (?, ?, ?, 1, datetime('now'))`
      ).run(def.id, tag.id, value);

      activeAlarms.set(def.id, result.lastInsertRowid);

      if (io) {
        io.emit('alarm_triggered', {
          eventId: result.lastInsertRowid,
          alarmDefId: def.id,
          tagId: tag.id,
          tagName: tag.name,
          alarmName: def.name,
          severity: def.severity,
          condition: def.condition,
          threshold: def.threshold,
          value,
          message: def.message,
          triggeredAt: new Date().toISOString(),
        });
      }
    } else if (!triggered && alreadyActive) {
      // Alarm cleared
      const eventId = activeAlarms.get(def.id);
      db.prepare(
        `UPDATE alarm_events SET active = 0, cleared_at = datetime('now')
         WHERE id = ?`
      ).run(eventId);

      activeAlarms.delete(def.id);

      if (io) {
        io.emit('alarm_cleared', {
          eventId,
          alarmDefId: def.id,
          tagId: tag.id,
          clearedAt: new Date().toISOString(),
        });
      }
    }
  }
}

function acknowledge(eventId, ackBy) {
  const db = getDb();
  db.prepare(
    `UPDATE alarm_events SET acknowledged = 1, ack_by = ?, ack_at = datetime('now')
     WHERE id = ?`
  ).run(ackBy || 'user', eventId);
}

module.exports = { check, acknowledge };
