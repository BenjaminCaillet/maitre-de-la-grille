# Reprise de session — Les Paris Sont Ouverts

État au 1er décembre 2026. À lire avant de reprendre le travail (par toi ou par Claude dans une nouvelle session).

## Le projet en bref

- Jeu de quiz télévisé façon années 70, en 3D (three.js), multijoueur (Node, Express, WebSocket). Le serveur fait autorité sur l’état des salles.
- Dépôt : github.com/BenjaminCaillet/maitre-de-la-grille. En ligne : https://le-dernier-debout-aebe.onrender.com (Render redéploie tout seul après les tests GitHub Actions).
- Fichiers principaux : `server.js` (règles, salles, paris, finale), `public/app.js` (interface), `public/scene.js` + `public/decors.js` (3D, 5 décors), `public/audio.js` (musiques et sons synthétisés), `questions.js` + `questions/*.js` (questions), `test/game.test.js` (30 tests, `npm test`).
- Partie accélérée pour vérifier en local : configuration « quiz-rapide » dans `.claude/launch.json` (variable `SPEED=0.25`, port 3001).

## Dernières nouveautés (en ligne depuis le 1er décembre 2026)

Tout est poussé sur GitHub (dernier commit 79f9674) :

1. `3713208` Voix de Gégé : scripts de génération locale (en pause, voir plus bas).
2. `0e768de` Mode équipes : la réponse la plus votée de l’équipe compte pour tous ses membres, noms des coéquipiers sous chaque réponse. Paris : miser sur la bonne réponse (×2 / ×2,5 / ×3 selon la difficulté, ×1,6 en vrai/faux). Sources retirées de l’écran de jeu.
3. `6721558` CREDITS.md : toutes les sources (photos, OpenQuizzDB avec les noms des rédacteurs, Deezer, mélodies) sont citées dans ce fichier.
4. `159764c` Finalistes : enseigne lumineuse « Finaliste » avec leur nom, et marche depuis leur siège jusqu’à la scène.
5. `6d12ae3` Nouvelle émission : les éliminés (bots et humains encore connectés) retrouvent automatiquement leur siège (corrige « un bot reste seul dans les gradins après le match »).


## Mode « Anime & JV » avec images

- Mode renommé « Anime & JV » dans `public/app.js` (entrée `blindjv`) : thèmes Anime, Jeux vidéo et les deux blind tests.
- 35 photos libres ajoutées dans `scripts/images.js` et téléchargées dans `public/img/q/` : 15 lieux réels liés à un animé (catégorie Anime) et 14 consoles d’Evan-Amos et 6 personnages en cosplay (Mario, Link, Pac-Man, Pikachu en Jeux vidéo ; Naruto, Sailor Moon en Anime ; statues Gundam et Totoro retirées : pas de liberté de panorama au Japon). Crédits dans CREDITS.md. 30 tests OK.
- Vérifié à l’écran (consoles et lieux d’animés s’affichent). PlayStation 1 et 2 ajoutées.

## En pause, à ne pas relancer sans demande

- **Voix de Gégé (doublage avec ta voix)** : F5-TTS puis Chatterbox ont été essayés en local, aucun ne reproduisait ta voix. Piste fiable trouvée : XTTS v2 (français natif) puis conversion RVC (logiciel Applio) entraînée sur 10 à 15 minutes d’enregistrements propres de ta voix ; ou enregistrer soi-même les 118 répliques de TEXTES-NARRATEUR.txt. Les environnements Python ont été supprimés. Scripts conservés : `scripts/voice-f5.js` (liste des répliques et manifeste), `scripts/voice-f5.py`, `scripts/voice-chatterbox.py`, `scripts/voice-ref.py`. Ton enregistrement est dans `dubs/` (ignoré par git). Le jeu lit `public/voice/manifest.json` s’il existe, sinon Gégé babille.

## Prochaines étapes déjà évoquées

- 200 questions par thème : atteint partout (décembre 2026). Le thème « Blind test » mêle 100 mélodies jouées par le synthé et 104 extraits de musique classique (Deezer, famille « cl » dans questions/extraits-data.js). Anime, Jeux vidéo, Blind test JV et Blind test Animé sont à 400 chacun.
- Prochain palier convenu : 400 questions par thème.
- Monuments et Drapeaux ont été complétés par des questions texte (sans image) ; pour plus de photos de monuments, il faut télécharger des images (demander d’abord).
- Délai automatique entre deux questions : 8 s (AUTO_NEXT dans server.js).
- Quand tous les candidats encore en jeu ont répondu (ou joué leur joker), le chrono tombe à 5 s (HURRY dans server.js).
- Difficulté progressive : selon le numéro de la question (facile jusqu’à la 5e, normal jusqu’à la 10e, difficile ensuite ; PROG_EASY / PROG_NORMAL), plus selon le nombre de candidats.
- Fin d’émission : la réponse de la dernière question (ou du départage) s’affiche sous le nom du gagnant ; le générique défile seul mais se fait défiler à la main.
- Espace : 401 questions (maison-espace2.js, maison-espace3.js). Puis Musique 443, Télévision 429, Sport 417, Gastronomie 417, Nature & animaux 414 (fichiers maison-*2.js et *3.js). Puis Art 443, Loisirs 419, Histoire 417, BD 417. Puis Informatique & web 436, Mythologie 420, Monuments 413, Cartes 411, Classement 409 (classement3.js, classement4.js). Blind test 407 : 100 mélodies du synthé + 307 extraits classiques Deezer. Tous les thèmes sont à 400 ou plus.
- scripts/deezer.js est incrémental : il garde les identifiants déjà trouvés et ne cherche que les nouveaux morceaux (--tout pour tout refaire). Toujours relire les correspondances affichées (titre, album) : la recherche tombe parfois sur un autre morceau ou un arrangement.
- Jamais vérifié à l’écran : l’écran du départage par estimation en finale (couvert par les tests).
- README.md et AMELIORATIONS.md sont dépassés (modes, fonctionnalités récentes).

## Règles de travail convenues

- Demander avant chaque mise en ligne (push) et avant tout téléchargement.
- Pas d’émojis dans l’interface (mots ou symboles ✓ ♥ ★ à la place).
- Ne pas changer les règles du jeu sans demander.
- Ne jamais committer `.env` ; `dubs/` et `public/voice/` sont ignorés par git.
- Pour les questions : faits vérifiables, pas de doublons (un script de détection a été utilisé, les questions jumelles ne tombent jamais dans la même émission), sources citées dans CREDITS.md et non affichées en jeu.
