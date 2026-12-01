# Les Paris Sont Ouverts

Quiz multijoueur façon plateau télé des années 70. Un présentateur ouvre le plateau, les candidats s'installent dans un amphithéâtre 3D (80 sièges : 8 rangs de 10, décalés en quinconce). Une question à 4 choix s'affiche sur tous les écrans, 15 secondes pour répondre, puis la bonne réponse s'illumine en vert. Chaque candidat a 3 cœurs ; une mauvaise réponse ou un silence en coûte un ; à zéro il est éjecté du plateau. Le dernier debout devient le roi du gradin.

Toutes les fonctions (options du présentateur, émotes, invitation, accessibilité…) sont listées dans [AMELIORATIONS.md](AMELIORATIONS.md).

- **Connexion** : un pseudo libre + un personnage créé dans « la loge ». Pas de compte, pas de mot de passe.
- **3D** : Three.js, personnages construits par code (aucun modèle à télécharger). Si la carte graphique lâche, la salle se relance en 3D légère.
- **Son** : musique et bruitages synthétisés dans le navigateur (aucun fichier audio).
- **Thèmes** : 20 catégories, le présentateur choisit celles de l'émission avant de commencer.
- Le serveur fait foi (réponses, cœurs, éliminations) : impossible de tricher depuis le navigateur. Les parties vivent en mémoire.

## Lancer en local
```
npm install
copy .env.example .env      # puis mettre une longue chaîne aléatoire dans SESSION_SECRET
npm start
```
Ouvre http://localhost:3000. Il faut Node 18 ou plus.

**Tests automatiques** : `npm test` joue 7 parties accélérées (cœurs, éjection, égalité, départage, options du présentateur).

**Tester seul avec plusieurs joueurs** : ouvre `http://localhost:3000/?multi` dans plusieurs onglets. Avec `?multi`, chaque onglet garde sa propre identité.

## Déployer sur Render (gratuit, https automatique)
1. Mettre le projet sur GitHub (dépôt privé possible). Le `.gitignore` exclut `node_modules` et `.env`.
2. Sur https://render.com : **New > Blueprint**, choisir le dépôt. Render lit `render.yaml` :
   région Francfort, `SESSION_SECRET` généré automatiquement, `MIN_PLAYERS=5`, contrôle de santé sur `/healthz`.
3. L'adresse sera du type `https://le-dernier-debout.onrender.com`. `BASE_URL` est déduit tout seul sur Render.
4. Chaque `git push` redéploie automatiquement.

Offre gratuite : le serveur s'endort après 15 minutes sans visite et met environ une minute à se réveiller ; une partie en cours est perdue s'il s'endort ou redémarre. Pour une soirée de jeu, ouvrir le site quelques minutes avant suffit. L'offre payante la plus petite supprime la mise en veille.

## Ailleurs (Railway, VPS…)
- Build : `npm install` — lancement : `npm start`.
- Variables : `BASE_URL` (URL publique en https, obligatoire hors Render), `SESSION_SECRET`, `MIN_PLAYERS`.
- Sur un VPS, placer le serveur derrière Caddy ou Nginx pour le https, en transmettant les WebSocket (`/ws`).

## Fichiers
- `server.js` : connexion par pseudo, WebSocket `/ws`, logique des salles.
- `questions.js` : `[catégorie, question, bonne réponse, [3 mauvaises]]`, avec les règles d'écriture en tête de fichier.
- `public/app.js` : écrans (loge, accueil, plateau), réseau, minuteur.
- `public/scene.js` : amphithéâtre 3D, animations, aperçu de la loge.
- `public/avatar.js` : construction des personnages (traits et couleurs).
- `public/audio.js` : musique et effets.
- `public/style.css` : direction artistique.

## Voix de Gégé (présentateur automatique)
La voix est générée **une fois** avec Azure Speech (voix neuronale suisse romande, niveau gratuit) et rangée dans `public/voice/`.
1. Mettre `AZURE_SPEECH_KEY` et `AZURE_SPEECH_REGION` dans `.env` (voir `.env.example`).
2. `node scripts/voice-gen.js --dry` pour compter (≈ 81 000 caractères pour tout, le gratuit en permet 500 000 par mois).
3. `node scripts/voice-gen.js --only=lines` (≈ 5 min), puis `node scripts/voice-gen.js` pour les questions (≈ 1 h 30, peut être interrompu et relancé).
4. Commiter `public/voice/` et pousser : le site joue les fichiers, la clé n'est jamais en ligne.
Sans ces fichiers, Gégé babille. Après avoir ajouté des questions, relancer l'étape 3 : seules les nouvelles sont générées.
