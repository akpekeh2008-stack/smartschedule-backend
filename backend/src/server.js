require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { init } = require('./db');
const authRoutes = require('./routes/auth');
const eventsRoutes = require('./routes/events');

const app = express();

// CORS : par défaut, seule votre application frontend peut appeler cette
// API. Définissez CORS_ORIGIN dans les variables d'environnement avec
// l'adresse de votre site (ex: https://celebrated-bonbon-f9717f.netlify.app).
// Plusieurs adresses séparées par une virgule sont acceptées. Si la
// variable n'est pas définie, l'API reste ouverte à tous (pratique en
// développement local, à éviter une fois en ligne).
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : true,
}));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'smartschedule-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/events', eventsRoutes);

// Gestion simple des erreurs non prévues
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erreur interne du serveur.' });
});

const PORT = process.env.PORT || 3000;

init()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`SmartSchedule API en écoute sur le port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Erreur lors de l'initialisation de la base de données :", err.message);
    process.exit(1);
  });
