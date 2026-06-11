const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const AlarmManager = require('../alarm/AlarmManager');

router.get('/events', (req, res) => {
  const db = getDb();
  const { active, limit = 100 } = req.query;
  let query = `
    SELECT ae.*, ad.name as alarm_name, ad.severity, ad.condition, ad.threshold, ad.message,
           t.name as tag_name, t.unit
    FROM alarm_events ae
    JOIN alarm_definitions ad ON ae.alarm_def_id = ad.id
    JOIN tags t ON ae.tag_id = t.id
  `;
  const params = [];
  if (active !== undefined) {
    query += ' WHERE ae.active = ?';
    params.push(active === 'true' ? 1 : 0);
  }
  query += ' ORDER BY ae.triggered_at DESC LIMIT ?';
  params.push(parseInt(limit));

  const events = db.prepare(query).all(...params);
  res.json(events.map(e => ({ ...e, active: !!e.active, acknowledged: !!e.acknowledged })));
});

router.post('/events/:id/acknowledge', (req, res) => {
  const { ack_by } = req.body;
  AlarmManager.acknowledge(parseInt(req.params.id), ack_by);
  res.json({ success: true });
});

router.get('/definitions', (req, res) => {
  const db = getDb();
  const defs = db.prepare(
    `SELECT ad.*, t.name as tag_name, d.name as device_name
     FROM alarm_definitions ad
     JOIN tags t ON ad.tag_id = t.id
     JOIN devices d ON t.device_id = d.id`
  ).all();
  res.json(defs.map(d => ({ ...d, enabled: !!d.enabled })));
});

router.put('/definitions/:id', (req, res) => {
  const db = getDb();
  const { name, condition, threshold, severity, message, enabled } = req.body;
  db.prepare(
    `UPDATE alarm_definitions SET
       name=COALESCE(?,name), condition=COALESCE(?,condition),
       threshold=COALESCE(?,threshold), severity=COALESCE(?,severity),
       message=COALESCE(?,message), enabled=COALESCE(?,enabled)
     WHERE id=?`
  ).run(
    name ?? null, condition ?? null, threshold ?? null, severity ?? null,
    message ?? null, enabled !== undefined ? (enabled ? 1 : 0) : null,
    req.params.id
  );
  res.json({ success: true });
});

router.delete('/definitions/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM alarm_definitions WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

module.exports = router;
