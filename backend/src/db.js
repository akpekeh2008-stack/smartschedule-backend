const { Pool } = require('pg');

// SmartSchedule utilise PostgreSQL (par exemple une base gratuite Supabase),
// au lieu de SQLite : cela permet aux données de survivre aux redémarrages
// même sur les hébergeurs gratuits dont le disque n'est pas persistant
// (c'est le cas des services web gratuits de Render, par exemple).
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn('⚠️  DATABASE_URL manquant. Copiez .env.example vers .env et renseignez votre chaîne de connexion PostgreSQL.');
}

const pool = new Pool({
  connectionString,
  ssl: connectionString && connectionString.includes('localhost')
    ? false
    : { rejectUnauthorized: false },
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT DEFAULT '',
      profile_type TEXT DEFAULT 'student',
      custom_job TEXT DEFAULT '',
      reminder_sound TEXT DEFAULT 'chime',
      custom_sound_data TEXT,
      custom_sound_name TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  // Migration défensive pour une base créée avant l'ajout des sonneries.
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reminder_sound TEXT DEFAULT 'chime';`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_sound_data TEXT;`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_sound_name TEXT;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('course','meeting','appointment','task')),
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      reminder_minutes INTEGER DEFAULT 15,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  await pool.query(`CREATE INDEX IF NOT EXISTS idx_events_user_date ON events(user_id, date);`);

  // Migration défensive pour une base créée avant l'ajout des rappels.
  await pool.query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS reminder_minutes INTEGER DEFAULT 15;`);
}

module.exports = { pool, init };
