require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { init } = require('./db');
const authRoutes = require('./routes/auth');
const eventsRoutes = require('./routes/events');

const app = express();

app.use(cors());
app.use(express.json());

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
