function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Renvoie la liste des événements existants qui chevauchent le créneau donné,
 * pour le même utilisateur et la même date. `excludeId` permet d'ignorer
 * l'événement en cours de modification.
 */
async function findConflicts(pool, { userId, date, start, end, excludeId }) {
  const { rows } = await pool.query(
    `SELECT * FROM events WHERE user_id = $1 AND date = $2 AND id != $3`,
    [userId, date, excludeId || -1]
  );

  const s = toMinutes(start);
  const e = toMinutes(end);

  return rows.filter((ev) => {
    const es = toMinutes(ev.start_time);
    const ee = toMinutes(ev.end_time);
    return s < ee && e > es;
  });
}

module.exports = { findConflicts, toMinutes };
