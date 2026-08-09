const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { pool } = require('../db');
const { requireAuth, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

const VALID_TYPES = ['student', 'teacher', 'employee', 'entrepreneur', 'other'];

// Limite les tentatives de connexion/inscription par adresse IP, pour
// empêcher un robot d'essayer des milliers de mots de passe d'affilée.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 tentatives par fenêtre de 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de tentatives. Merci de réessayer dans quelques minutes.' },
});

function publicUser(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    profileType: u.profile_type,
    customJob: u.custom_job,
  };
}

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
}

// POST /api/auth/register
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Un compte existe déjà avec cet email.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const insert = await pool.query(
      'INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) RETURNING *',
      [email.toLowerCase(), passwordHash, name || '']
    );

    const user = insert.rows[0];
    const token = signToken(user.id);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis.' });
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const user = result.rows[0];
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
    }

    const token = signToken(user.id);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.userId]);
    const user = result.rows[0];
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/me — mise à jour du profil (nom, type, métier personnalisé)
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const { name, profileType, customJob } = req.body || {};

    if (profileType && !VALID_TYPES.includes(profileType)) {
      return res.status(400).json({ error: 'Type de profil invalide.' });
    }

    const result = await pool.query(
      `UPDATE users SET name = $1, profile_type = $2, custom_job = $3 WHERE id = $4 RETURNING *`,
      [name ?? '', profileType || 'student', customJob ?? '', req.userId]
    );

    res.json({ user: publicUser(result.rows[0]) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
