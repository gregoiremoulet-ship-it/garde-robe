# Maison — garde-robe

Appli web (PWA) pour gérer son dressing et trouver une tenue le matin.

- `public/index.html` : coquille de la page
- `public/style.css` : design « magazine »
- `public/data.js` : pièces et looks par défaut (`DEF`, `DEFL`) et renommages (`REN`)
- `public/app.js` : logique (stockage local IndexedDB, migration des données, météo Open-Meteo, générateur de tenues, vues)
- `public/sw.js` : cache hors ligne (ouverture instantanée)
- `server.js` : serveur Express statique + proxy d'images (`/api/img`)

Lancer en local : `npm install` puis `npm start`. Déployé sur Render à chaque push sur `main`.
Pour une nouvelle version : incrémenter `VERSION` dans `app.js` (l'appli propose alors la mise à jour).
