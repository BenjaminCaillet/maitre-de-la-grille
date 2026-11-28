# Feuille de route

## Déjà fait
- Amphithéâtre 3D (81 sièges en quinconce), personnages 3D construits par code, animations (main levée, flash, éjection, victoire).
- La loge : pseudo libre + personnage (9 traits), sans Discord.
- Direction artistique télé années 70 : rayons de soleil, écran cathodique, typo Shrikhand, palette brun/orange/moutarde/sarcelle.
- Musique funk + musique de réflexion + bruitages, synthétisés (aucun fichier). Réglages son.
- 356 questions, 20 thèmes, filtre des thèmes par le présentateur (préréglages Tout / Spécial Suisse / Divertissement / Savoir).
- Statistiques de réponses après chaque question, emotes, reconnexion, spectateurs, mobile.
- En ligne sur Render (https), redéploiement automatique à chaque envoi sur GitHub.

Les règles du jeu ne changent pas. Tout ce qui touche au déroulé est proposé comme **option du présentateur, désactivée par défaut**.

## 50 nouvelles améliorations

### L'émission (mise en scène)
1. **Générique d'ouverture** de 5 s : la caméra survole la salle, le nom du jeu s'affiche en lettres qui clignotent, jingle.
2. **Annonce du thème** avant chaque question : un panneau qui pivote (« Et maintenant… GÉOGRAPHIE ! »), 2 s de suspense.
3. **Caméra qui suit l'action** : gros plan sur le présentateur au lancement, plan large pendant la réflexion, zoom sur les éliminés à la révélation.
4. **Les lumières de la salle virent au rouge** sur les 5 dernières secondes, puis se coupent d'un coup à zéro.
5. **Applaudimètre** : une jauge à aiguille façon années 70 qui monte selon le nombre de bonnes réponses.
6. **Écran de fin façon générique** : noms des joueurs qui défilent avec leur rang d'élimination, sur la musique.
7. **Podium 3D** pour les 3 derniers survivants, avec confettis et feux d'artifice en papier.
8. **Chaises vides qui s'éteignent** après une éjection : la salle se vide visiblement au fil de l'émission.
9. **Faux public** (figurants grisés) dans les sièges libres quand il y a peu de joueurs, pour que la salle ne paraisse pas vide.
10. **Pause publicité** optionnelle entre deux manches : fausse réclame rétro de 10 s (dessin animé, slogan absurde), le temps que le présentateur respire.

### Personnages et loge
11. **Plus de traits** : barbe, boucles d'oreilles, nœud papillon, pattes d'éléphant, coupe « mulet ».
12. **Palettes vintage** : 4 ambiances de couleurs prédéfinies (disco, velours côtelé, néon, sépia).
13. **Expression qui change** selon le jeu : sourire si bonne réponse, grimace si erreur, panique à 3 secondes.
14. **Pancarte personnalisée** que le personnage brandit dans les gradins (texte court filtré).
15. **Accessoires gagnés** (cosmétiques seulement) : couronne pour une victoire, étoile après 3 émissions jouées.
16. **Photo souvenir** : capture du personnage à télécharger depuis la loge.
17. **Personnage du présentateur** distinct : micro, veste à paillettes, perruque proposée.
18. **Duplication rapide** : « Me faire un jumeau » pour garder un style et ne changer qu'une couleur.

### Options du présentateur (désactivées par défaut)
19. **Durée de réflexion** réglable : 10, 15 (par défaut) ou 20 s.
20. **Difficulté progressive** : questions faciles au début, plus dures quand il reste peu de joueurs (nécessite un champ difficulté).
21. **Lancement automatique** de la question suivante après 8 s, pour un présentateur qui veut jouer l'animateur au micro.
22. **Question de départage** en cas d'égalité finale (plus proche d'un nombre).
23. **Thème imposé par manche** : le présentateur choisit le thème de la prochaine question parmi 3 tirés au sort.
24. **Mode « finale »** : à 2 survivants, ils descendent sur la scène face à face (simple mise en scène, mêmes règles).
25. **Limite de places** : réduire la salle à 20 ou 40 sièges pour les petits groupes (la salle de 81 reste par défaut).
26. **Salle privée** : non listée sur l'accueil, accès par code uniquement.
27. **Renvoyer un joueur** du plateau avant le début (pseudo inapproprié).
28. **Transfert du rôle de présentateur** s'il se déconnecte plus d'une minute.

### Questions
29. **Champ difficulté (1 à 3)** sur chaque question.
30. **« Le saviez-vous ? »** : une anecdote de 1 phrase affichée après la révélation.
31. **Questions à image** : drapeaux, blasons des cantons, silhouettes de sommets, tableaux.
32. **Questions sonores** : cri d'animal, jingle célèbre, accent régional.
33. **Pas de répétition** : une question vue par la salle ne revient pas pendant la soirée.
34. **Bouton « signaler »** discret sur une question douteuse, avec liste à relire pour toi.
35. **Éditeur de questions** dans le navigateur, protégé par un mot de passe administrateur.
36. **Packs saisonniers** : Escalade, Fête nationale, Noël, Carnaval de Bâle, Fête des Vignerons.

### Social et Suisse
37. **Lien d'invitation** direct (`/s/ABCD`) et **QR code** affiché à l'écran du présentateur.
38. **Mode « écran TV »** pour le présentateur : plein écran à projeter, gros texte, sans boutons de joueur.
39. **Réactions rapides** pendant la révélation (rire, « oh non », bravo) en petites bulles au-dessus des têtes.
40. **Classement de la soirée** sur plusieurs émissions dans la même salle.
41. **Interface en allemand et en italien** (et questions traduites) pour toute la Suisse.
42. **Équipes par canton** : chaque joueur choisit un blason, classement des cantons en fin de soirée (cosmétique).

### Accessibilité et confort
43. **Mode daltonien** : bonne/mauvaise réponse aussi indiquées par des icônes, pas seulement par la couleur.
44. **Taille du texte** réglable et contraste renforcé.
45. **Sous-titres des sons** (« buzzer », « applaudissements ») pour jouer sans le son.
46. **Raccourcis clavier** A/B/C/D pour répondre, Espace pour lancer le challenge.
47. **Mode économie** : 3D simplifiée automatique sur les téléphones lents, avec un bouton pour forcer la 2D.

### Technique
48. **Tests automatiques** de la logique (cœurs, éjection, égalité, reconnexion) lancés à chaque envoi sur GitHub.
49. **Sauvegarde des salles** pendant un redémarrage du serveur (Render redémarre à chaque mise à jour).
50. **Statistiques anonymes** : questions les plus ratées, thèmes préférés, durée moyenne d'une émission, pour améliorer la banque.

## Par où commencer (meilleur rapport effet / effort)
1. Annonce du thème + lumières rouges + chaises qui s'éteignent (2, 4, 8) : l'émission gagne beaucoup en tension.
2. Lien d'invitation + QR code + mode écran TV (37, 38) : indispensable pour une soirée réelle.
3. « Le saviez-vous ? » + pas de répétition (30, 33) : les questions deviennent un vrai moment.
4. Raccourcis clavier + mode daltonien (43, 46).
