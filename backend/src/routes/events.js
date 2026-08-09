const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { findConflicts, toMinutes } = require('../utils/conflicts');

const router = express.Router();
router.use(requireAuth);

const VALID_TYPES = ['course', 'meeting', 'appointment', 'task'];
const VALID_REMINDERS = [0, 5, 10, 15, 30, 60, 120];

function normalizeReminder(v) {
  const n = Number(v);
  return VALID_REMINDERS.includes(n) ? n : 15;
}

function toApi(ev) {
  return {
    id: ev.id,
    title: ev.title,
    type: ev.type,
    date: ev.date,
    start: ev.start_time,
    end: ev.end_time,
    location: ev.location,
    notes: ev.notes,
    reminderMinutes: ev.reminder_minutes,
  };
}

function validatePayload(body) {
  const { title, type, date, start, end } = body || {};
  if (!title || !type || !date || !start || !end) {
    return 'Titre, type, date et horaires sont obligatoires.';
  }
  if (!VALID_TYPES.includes(type)) {
    return "Type d'événement invalide.";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return 'Format de date invalide (attendu AAAA-MM-JJ).';
  }
  if (toMinutes(end) <= toMinutes(start)) {
    return "L'heure de fin doit être après l'heure de début.";
  }
  return null;
}

// GET /api/events?from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/', async (req, res, next) => {
  try {
    const { from, to } = req.query;
    let result;
    if (from && to) {
      result = await pool.query(
        'SELECT * FROM events WHERE user_id = $1 AND date BETWEEN $2 AND $3 ORDER BY date, start_time',
        [req.userId, from, to]
      );
    } else {
      result = await pool.query(
        'SELECT * FROM events WHERE user_id = $1 ORDER BY date, start_time',
        [req.userId]
      );
    }
    res.json({ events: result.rows.map(toApi) });
  } catch (err) {
    next(err);
  }
});

// POST /api/events
router.post('/', async (req, res, next) => {
  try {
    const error = validatePayload(req.body);
    if (error) return res.status(400).json({ error });

    const { title, type, date, start, end, location, notes } = req.body;
    const reminderMinutes = normalizeReminder(req.body.reminderMinutes);

    const conflicts = await findConflicts(pool, { userId: req.userId, date, start, end });

    const insert = await pool.query(
      `INSERT INTO events (user_id, title, type, date, start_time, end_time, location, notes, reminder_minutes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [req.userId, title, type, date, start, end, location || '', notes || '', reminderMinutes]
    );

    res.status(201).json({
      event: toApi(insert.rows[0]),
      conflicts: conflicts.map(toApi),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/events/:id
router.put('/:id', async (req, res, next) => {
  try {
    const existingResult = await pool.query(
      'SELECT * FROM events WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    const existing = existingResult.rows[0];
    if (!existing) return res.status(404).json({ error: 'Événement introuvable.' });

    const error = validatePayload(req.body);
    if (error) return res.status(400).json({ error });

    const { title, type, date, start, end, location, notes } = req.body;
    const reminderMinutes = normalizeReminder(req.body.reminderMinutes);

    const conflicts = await findConflicts(pool, {
      userId: req.userId,
      date,
      start,
      end,
      excludeId: existing.id,
    });

    const update = await pool.query(
      `UPDATE events SET title=$1, type=$2, date=$3, start_time=$4, end_time=$5, location=$6, notes=$7, reminder_minutes=$8, updated_at=now()
       WHERE id = $9 AND user_id = $10 RETURNING *`,
      [title, type, date, start, end, location || '', notes || '', reminderMinutes, existing.id, req.userId]
    );

    res.json({
      event: toApi(update.rows[0]),
      conflicts: conflicts.map(toApi),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/events/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const result = await pool.query(
      'DELETE FROM events WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Événement introuvable.' });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
