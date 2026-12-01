# Reprise de session — Le Roi du Gradin

État au 1er décembre 2026. À lire avant de reprendre le travail (par toi ou par Claude dans une nouvelle session).

## Le projet en bref

- Jeu de quiz télévisé façon années 70, en 3D (three.js), multijoueur (Node, Express, WebSocket). Le serveur fait autorité sur l’état des salles.
- Dépôt : github.com/BenjaminCaillet/maitre-de-la-grille. En ligne : https://le-dernier-debout-aebe.onrender.com (Render redéploie tout seul après les tests GitHub Actions).
- Fichiers principaux : `server.js` (règles, salles, paris, finale), `public/app.js` (interface), `public/scene.js` + `public/decors.js` (3D, 5 décors), `public/audio.js` (musiques et sons synthétisés), `questions.js` + `questions/*.js` (questions), `test/game.test.js` (30 tests, `npm test`).
- Partie accélérée pour vérifier en local : configuration « quiz-rapide » dans `.claude/launch.json` (variable `SPEED=0.25`, port 3001).

## Ce qui n’est pas encore en ligne

5 commits locaux, pas encore poussés sur GitHub (donc pas sur le site) :

1. `3713208` Voix de Gégé : scripts de génération locale (en pause, voir plus bas).
2. `0e768de` Mode équipes : la réponse la plus votée de l’équipe compte pour tous ses membres, noms des coéquipiers sous chaque réponse. Paris : miser sur la bonne réponse (×2 / ×2,5 / ×3 selon la difficulté, ×1,6 en vrai/faux). Sources retirées de l’écran de jeu.
3. `6721558` CREDITS.md : toutes les sources (photos, OpenQuizzDB avec les noms des rédacteurs, Deezer, mélodies) sont citées dans ce fichier.
4. `159764c` Finalistes : enseigne lumineuse « Finaliste » avec leur nom, et marche depuis leur siège jusqu’à la scène.
5. `6d12ae3` Nouvelle émission : les éliminés (bots et humains encore connectés) retrouvent automatiquement leur siège (corrige « un bot reste seul dans les gradins après le match »).

Pour les mettre en ligne : `git push origin main`.

## Travail en cours : mode « Anime & JV » avec images

Demande : renommer le mode « Blind test JV & animés » en « Anime & JV » et y ajouter des questions en images, avec des images libres de droits.

- Contrainte : les personnages d’animés et de jeux vidéo sont protégés, il n’existe pas d’images libres d’eux sur Wikimedia Commons.
- Solution retenue :
  - **Lieux réels devenus célèbres grâce à un animé** (photos libres sur Commons) : passage à niveau de Kamakura-Kōkō-Mae (Slam Dunk), sanctuaire Washinomiya (Lucky Star), gare de Hida-Furukawa (Your Name), Petite Venise de Colmar (Le Château ambulant), remparts de Visby (Kiki la petite sorcière), ancienne école de Toyosato (K-On!), lac Ashi à Hakone (Evangelion), forêt de Shiratani Unsuikyo à Yakushima (Princesse Mononoké), Dōgo Onsen (Le Voyage de Chihiro), Maienfeld (Heidi), etc. Les liens, licences et auteurs de la plupart ont déjà été trouvés (recherche Commons interrompue par la limite de requêtes de l’API : refaire la recherche pour les escaliers du sanctuaire Suga, Shinjuku Gyoen, Chichibu, Akihabara, Takayama et Maienfeld).
  - **Consoles de jeux** : photos de l’utilisateur Evan-Amos sur Commons, dans le domaine public (NES, Super Nintendo, N64, GameCube, Wii, Switch, PlayStation 1 et 2, Xbox, Game Boy, Mega Drive, Dreamcast…), pour « Quelle est cette console ? ».
- À faire :
  1. demander l’accord avant de télécharger les images (une quarantaine, quelques Mo) ;
  2. les ajouter à `scripts/images.js` (même format que Art et Monuments : fichier, lien 960 px, thème, question, réponse, 3 mauvaises réponses, niveau, zone de zoom, crédit) et lancer `node scripts/images.js --download` ;
  3. les mettre dans les thèmes « Anime » et « Jeux vidéo » ;
  4. renommer le mode dans `public/app.js` (tableau `MODES`, entrée `blindjv`) et y inclure les thèmes Anime et Jeux vidéo en plus des deux blind tests ;
  5. ajouter les crédits des nouvelles photos dans CREDITS.md.

## En pause, à ne pas relancer sans demande

- **Voix de Gégé (doublage avec ta voix)** : F5-TTS puis Chatterbox ont été essayés en local, aucun ne reproduisait ta voix. Piste fiable trouvée : XTTS v2 (français natif) puis conversion RVC (logiciel Applio) entraînée sur 10 à 15 minutes d’enregistrements propres de ta voix ; ou enregistrer soi-même les 118 répliques de TEXTES-NARRATEUR.txt. Les environnements Python ont été supprimés. Scripts conservés : `scripts/voice-f5.js` (liste des répliques et manifeste), `scripts/voice-f5.py`, `scripts/voice-chatterbox.py`, `scripts/voice-ref.py`. Ton enregistrement est dans `dubs/` (ignoré par git). Le jeu lit `public/voice/manifest.json` s’il existe, sinon Gégé babille.

## Prochaines étapes déjà évoquées

- 200 questions par thème : faits pour Sciences, Corps humain, Inventions, Vie quotidienne, Cartes (189, plus de pays reconnaissables) et les blind tests JV et animés (203 chacun). Restent surtout Espace, Littérature, Maths & logique, Informatique & web, Mythologie, Montagnes & Alpes, Jeux vidéo (~100 chacun). Plus délicats : Drapeaux (à dessiner en code), Monuments (photos à télécharger), Blind test mélodies (notes écrites à la main).
- Les thèmes Télévision, Célébrités, Langue française, Culture générale et Cinéma ont maintenant ~100 questions maison chacun (pour le filtre « Sans OpenQuizzDB »).
- Jamais vérifié à l’écran : l’écran du départage par estimation en finale (couvert par les tests).
- README.md et AMELIORATIONS.md sont dépassés (modes, fonctionnalités récentes).

## Règles de travail convenues

- Demander avant chaque mise en ligne (push) et avant tout téléchargement.
- Pas d’émojis dans l’interface (mots ou symboles ✓ ♥ ★ à la place).
- Ne pas changer les règles du jeu sans demander.
- Ne jamais committer `.env` ; `dubs/` et `public/voice/` sont ignorés par git.
- Pour les questions : faits vérifiables, pas de doublons (un script de détection a été utilisé, les questions jumelles ne tombent jamais dans la même émission), sources citées dans CREDITS.md et non affichées en jeu.
