const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const PLCManager = require('../plc/PLCManager');

router.get('/', (req, res) => {
  const db = getDb();
  const devices = db.prepare('SELECT * FROM devices').all();
  const result = devices.map(d => ({
    ...d,
    enabled: !!d.enabled,
    status: PLCManager.getStatus(d.id),
  }));
  res.json(result);
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Not found' });
  res.json({ ...device, enabled: !!device.enabled, status: PLCManager.getStatus(device.id) });
});

router.post('/', (req, res) => {
  const { name, type, host, port, enabled = true } = req.body;
  if (!name || !type || !host) {
    return res.status(400).json({ error: 'name, type, host are required' });
  }
  const db = getDb();
  const result = db.prepare(
    'INSERT INTO devices (name, type, host, port, enabled) VALUES (?, ?, ?, ?, ?)'
  ).run(name, type, host, port || null, enabled ? 1 : 0);

  res.status(201).json({ id: result.lastInsertRowid, name, type, host, port, enabled });
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Not found' });

  const { name, type, host, port, enabled } = req.body;
  db.prepare(
    `UPDATE devices SET name=COALESCE(?,name), type=COALESCE(?,type),
     host=COALESCE(?,host), port=COALESCE(?,port),
     enabled=COALESCE(?,enabled) WHERE id=?`
  ).run(
    name ?? null, type ?? null, host ?? null, port ?? null,
    enabled !== undefined ? (enabled ? 1 : 0) : null,
    req.params.id
  );

  if (enabled === false) PLCManager.disconnectDevice(parseInt(req.params.id));
  res.json({ ...device, ...req.body });
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  PLCManager.disconnectDevice(parseInt(req.params.id));
  db.prepare('DELETE FROM devices WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

module.exports = router;
