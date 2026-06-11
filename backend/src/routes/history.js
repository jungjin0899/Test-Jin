const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');

// GET /api/history?tag_id=1&from=2024-01-01T00:00:00&to=2024-01-01T01:00:00&limit=1000
router.get('/', (req, res) => {
  const db = getDb();
  const { tag_id, from, to, limit = 500 } = req.query;

  if (!tag_id) return res.status(400).json({ error: 'tag_id is required' });

  let query = `
    SELECT tv.*, t.name as tag_name, t.unit
    FROM tag_values tv
    JOIN tags t ON tv.tag_id = t.id
    WHERE tv.tag_id = ?
  `;
  const params = [tag_id];

  if (from) { query += ' AND tv.timestamp >= ?'; params.push(from); }
  if (to)   { query += ' AND tv.timestamp <= ?'; params.push(to); }

  query += ' ORDER BY tv.timestamp DESC LIMIT ?';
  params.push(parseInt(limit));

  const rows = db.prepare(query).all(...params);
  res.json(rows.reverse()); // Return chronological order
});

// GET /api/history/summary - last known value for each tag
router.get('/summary', (req, res) => {
  const db = getDb();
  const { device_id } = req.query;

  let query = `
    SELECT t.id as tag_id, t.name, t.address, t.unit, t.device_id,
           tv.value, tv.raw_value, tv.quality, tv.timestamp
    FROM tags t
    LEFT JOIN tag_values tv ON tv.id = (
      SELECT id FROM tag_values WHERE tag_id = t.id ORDER BY timestamp DESC LIMIT 1
    )
  `;
  const params = [];
  if (device_id) { query += ' WHERE t.device_id = ?'; params.push(device_id); }
  query += ' ORDER BY t.device_id, t.name';

  const rows = db.prepare(query).all(...params);
  res.json(rows);
});

module.exports = router;
