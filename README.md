# SmartSchedule — Backend

API backend pour l'application SmartSchedule. Gère les comptes utilisateurs,
les profils et les événements, avec détection automatique des conflits
d'horaires et rappels programmables.

**Base de données : PostgreSQL** (compatible avec Supabase, gratuit et
persistant — voir `../DEPLOY.md` à la racine pour le déploiement complet).

## 1. Installation locale

Prérequis : [Node.js](https://nodejs.org) 18+, et une base PostgreSQL
accessible (locale, ou un projet Supabase gratuit).

```bash
cd backend
npm install
cp .env.example .env
# éditez .env : renseignez DATABASE_URL et JWT_SECRET
npm start
```

Le serveur démarre sur `http://localhost:3000`. Testez avec :

```bash
curl http://localhost:3000/api/health
```

## 2. Aperçu de l'API

Toutes les routes (sauf inscription/connexion) nécessitent l'en-tête
`Authorization: Bearer <token>`.

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Créer un compte (`email`, `password`, `name`) |
| POST | `/api/auth/login` | Se connecter (`email`, `password`) |
| GET | `/api/auth/me` | Récupérer le profil connecté |
| PUT | `/api/auth/me` | Modifier le profil (`name`, `profileType`, `customJob`) |
| GET | `/api/events` | Lister les événements (`?from=YYYY-MM-DD&to=YYYY-MM-DD` optionnel) |
| POST | `/api/events` | Créer un événement (inclut `reminderMinutes`) |
| PUT | `/api/events/:id` | Modifier un événement |
| DELETE | `/api/events/:id` | Supprimer un événement |

`profileType` : `student`, `teacher`, `employee`, `entrepreneur`, `other`.
`type` d'événement : `course`, `meeting`, `appointment`, `task`.
`reminderMinutes` : `0`, `5`, `10`, `15`, `30`, `60`, `120`.

Chaque création/modification renvoie un tableau `conflicts` listant les
événements existants qui chevauchent le nouveau créneau.

## 3. Déploiement gratuit

Voir le guide complet `../DEPLOY.md` (Supabase + Render + Netlify).
Le fichier `render.yaml` permet un déploiement en un clic via
"New +" → "Blueprint" sur Render, une fois ce dossier poussé sur GitHub.

## 4. Sécurité — à faire avant une mise en ligne réelle

- Remplacer `JWT_SECRET` par une valeur longue et aléatoire.
- Ne jamais committer le fichier `.env` (déjà exclu par `.gitignore`).
- Ajouter une limite de tentatives de connexion avant une ouverture au public.
