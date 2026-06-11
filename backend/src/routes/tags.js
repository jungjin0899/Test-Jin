const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');

router.get('/', (req, res) => {
  const db = getDb();
  const { device_id } = req.query;
  const tags = device_id
    ? db.prepare('SELECT * FROM tags WHERE device_id = ?').all(device_id)
    : db.prepare('SELECT * FROM tags').all();
  res.json(tags.map(t => ({ ...t, enabled: !!t.enabled })));
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const tag = db.prepare('SELECT * FROM tags WHERE id = ?').get(req.params.id);
  if (!tag) return res.status(404).json({ error: 'Not found' });
  res.json({ ...tag, enabled: !!tag.enabled });
});

router.post('/', (req, res) => {
  const { device_id, name, address, data_type = 'WORD', scale = 1.0, offset = 0.0, unit, description, enabled = true } = req.body;
  if (!device_id || !name || !address) {
    return res.status(400).json({ error: 'device_id, name, address are required' });
  }
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO tags (device_id, name, address, data_type, scale, offset, unit, description, enabled)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(device_id, name, address, data_type, scale, offset, unit || null, description || null, enabled ? 1 : 0);
  res.status(201).json({ id: result.lastInsertRowid, device_id, name, address, data_type, scale, offset, unit, description, enabled });
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const tag = db.prepare('SELECT * FROM tags WHERE id = ?').get(req.params.id);
  if (!tag) return res.status(404).json({ error: 'Not found' });

  const { name, address, data_type, scale, offset, unit, description, enabled } = req.body;
  db.prepare(
    `UPDATE tags SET
       name=COALESCE(?,name), address=COALESCE(?,address),
       data_type=COALESCE(?,data_type), scale=COALESCE(?,scale),
       offset=COALESCE(?,offset), unit=COALESCE(?,unit),
       description=COALESCE(?,description),
       enabled=COALESCE(?,enabled)
     WHERE id=?`
  ).run(
    name ?? null, address ?? null, data_type ?? null,
    scale ?? null, offset ?? null, unit ?? null, description ?? null,
    enabled !== undefined ? (enabled ? 1 : 0) : null,
    req.params.id
  );
  res.json({ ...tag, ...req.body });
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// Alarm definitions for a tag
router.get('/:id/alarms', (req, res) => {
  const db = getDb();
  const alarms = db.prepare('SELECT * FROM alarm_definitions WHERE tag_id = ?').all(req.params.id);
  res.json(alarms);
});

router.post('/:id/alarms', (req, res) => {
  const { name, condition, threshold, severity = 'WARNING', message, enabled = true } = req.body;
  if (!name || !condition || threshold === undefined) {
    return res.status(400).json({ error: 'name, condition, threshold are required' });
  }
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO alarm_definitions (tag_id, name, condition, threshold, severity, message, enabled)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(req.params.id, name, condition, threshold, severity, message || null, enabled ? 1 : 0);
  res.status(201).json({ id: result.lastInsertRowid, tag_id: parseInt(req.params.id), name, condition, threshold, severity, message, enabled });
});

module.exports = router;
