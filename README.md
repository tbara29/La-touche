# La Touche

Compagnon de pêche à la ligne : poissons de saison, tailles légales, météo et marées, matériel, conseils, webcams et guide IA. Application web installable sur téléphone, utilisable sans réseau une fois ouverte.

## Mise en ligne (Cloudflare, comme Solarium)

1. Cloudflare > Workers et Pages > Créer > Importer un dépôt > `la-touche`.
2. Branche `main`, répertoire racine `/`, commande de build vide, commande de déploiement `npx wrangler deploy`.
3. Le nom du Worker doit rester `la-touche`. Chaque envoi sur `main` remet le site à jour.

## Activer le guide

Dans le Worker > Paramètres > Variables et secrets, ajouter le secret `ANTHROPIC_API_KEY`. Sans lui, tout fonctionne sauf le guide et la recherche de caméras. Ne jamais mettre la clé dans Git.

Limites réglables dans `wrangler.jsonc` : `QUOTA_PERSONNE` (20 questions par jour) et `QUOTA_TOTAL` (100 par jour). Fixer aussi un plafond de dépense dans la console Anthropic.

## Données

- Magasins de pêche : annuaire officiel des entreprises (recherche-entreprises.api.gouv.fr), lu depuis le navigateur. Ce qu'ils proposent : recherche en ligne du guide, gardée 30 jours pour tous.
- Avis des pêcheurs : `/api/avis`, anonymes, un par coin et par jour, effacés après 14 jours. Aucune adresse IP conservée, les coins personnels ne sont jamais envoyés.
- Météo de secours : MET Norway (CC BY 4.0), utilisée quand Open-Meteo refuse ou ne répond pas. Pas de rafales, environ 9 jours.
- Météo, vagues et marées : Open-Meteo, gratuit pour un usage non commercial. Publicité, abonnement ou boutique demandent leur offre payante.
- Les marées viennent d'un modèle : elles ne remplacent pas le Shom.
- Tailles et quotas relevés le 26 décembre 2026 dans `public/index.html` : à revoir chaque année.
- Fonds de carte : OpenStreetMap et photos aériennes IGN. Recherche de lieux : Géoplateforme IGN.
- Tutos : liens vers des vidéos YouTube de créateurs indépendants, avec leur vignette. Les vidéos restent chez leurs auteurs.
- Carte de pêche : photo ou PDF gardé sur l'appareil, jamais envoyé. Les PDF sont lus avec PDF.js (licence Apache 2.0, dossier `public/pdf`).
- Le Club et la bibliothèque de matériel : `worker/club.js`. Chaque publication est triée par Claude avant de paraître ; sans tri, elle attend la page `#moderation`, ouverte par le secret Cloudflare `ADMIN_CODE` (12 caractères au moins, jamais dans ce dépôt).
- L'indice de pêche est une estimation maison (saison, lumière, marée, vent, vagues, ciel) : voir `indice` dans `public/index.html`.
- Le carnet et les coins ajoutés restent sur l'appareil. Rien n'est envoyé au serveur, sauf les photos que l'on demande d'analyser.
- Visuels générés par IA.

## Fichiers

- `public/index.html` : l'application. `public/web.js` : météo, marées, guide, installation. `public/carte.js` : carte. `public/sw.js` : hors connexion.
- `worker/index.js` : serveur du guide et compteur quotidien.
- `npm test` : vérifications du serveur.
