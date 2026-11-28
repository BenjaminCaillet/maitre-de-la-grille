# Feuille de route — idées et améliorations

## Tes demandes : faisabilité

| Demande | Faisable ? | Comment |
|---|---|---|
| Amphithéâtre en 3D | Oui | Three.js (gratuit, open source) servi par Express. Caméra fixe face à la scène, légère rotation à la souris. Repli 2D automatique sur les téléphones trop faibles. |
| Personnages 3D | Oui | Personnages « low-poly » construits par code (corps, tête, cheveux, chapeau, accessoires). Pas de modèles à télécharger : léger et 100 % original. |
| Musique de fond + effets sonores | Oui | Sons générés en direct avec Web Audio (aucun fichier, aucun droit d'auteur) ou pistes libres de droits CC0. Bouton couper le son, volume séparé musique / effets. |
| Création de personnage | Oui | Écran « Loge » : forme du corps, couleur de peau, coiffure, tenue, accessoire, expression. Aperçu 3D qui tourne. |
| Login sans Discord (pseudo + skin) | Oui | Pseudo libre + personnage, stockés dans un cookie signé. Pas de mot de passe. Pseudo unique par salle, filtre des pseudos insultants. |

Les règles du jeu ne changent pas.

## Rendre le jeu visuellement original (et pas « généré par IA »)

Ce qui fait « IA » aujourd'hui : dégradé bleu nuit + doré, boutons arrondis génériques, police système, tout centré dans une carte, aucune texture, aucune imperfection.

Trois directions artistiques possibles (en choisir **une** et s'y tenir) :

1. **Maquette en carton** : le plateau est une maquette de télé en carton découpé, scotch visible, lumières de spots chaudes. Personnages façon figurines en bois peint. Typo de type tampon/pochoir.
2. **Télé des années 70** : écran cathodique légèrement bombé, lignes de balayage, couleurs orange / brun / crème, jingle au synthé analogique, chiffres à palettes pour le minuteur.
3. **Gradins de foot de quartier** : béton, peinture écaillée, panneaux à la main, mégaphone pour l'animateur, sons de foule.

Principes communs : une palette limitée (3 à 4 couleurs), une vraie police d'affichage, du grain/texture, des éléments pas parfaitement alignés, des animations avec du poids (rebond, anticipation), et un **nouveau nom** de jeu (l'actuel reprend celui de l'original).

## 50 améliorations

### Plateau et mise en scène
1. Amphithéâtre 3D avec caméra qui fait un léger travelling à chaque nouvelle question.
2. Projecteur qui balaie le public pendant la réflexion et s'arrête sur les joueurs éliminés.
3. Écran géant au-dessus de la scène qui affiche la question (au lieu d'une carte en haut de page).
4. Animation d'éjection : le siège bascule et le personnage est projeté hors de l'estrade.
5. Les sièges vides s'éteignent quand quelqu'un est éjecté, la salle « se vide » visuellement.
6. Animateur (le présentateur) représenté par son personnage sur la scène.
7. Réactions du public : les personnages applaudissent, se lèvent ou se prennent la tête selon leur réponse.
8. Ralenti + confettis sur le dernier survivant, podium final.
9. Lumières de la salle qui virent au rouge quand il reste moins de 5 secondes.
10. Mode « finale » : quand il reste 2 joueurs, ils descendent sur scène face à face.

### Personnages et identité
11. Créateur de personnage (corps, couleur, coiffure, tenue, accessoire, expression).
12. Bouton « aléatoire » pour générer un personnage en un clic.
13. Emotes pendant l'attente (saluer, danser, applaudir) visibles par toute la salle.
14. Personnage sauvegardé sur l'appareil pour les prochaines parties.
15. Accessoires à débloquer en jouant (couronne pour une victoire, etc.), uniquement cosmétiques.
16. Pseudo affiché sur un petit panneau au-dessus de la tête au survol.

### Son
17. Musique d'attente, musique de réflexion qui accélère, jingle de révélation.
18. Sons : siège qui grince à l'installation, buzzer de réponse, « ding » bonne réponse, « bzzt » mauvaise.
19. Tic-tac sur les 5 dernières secondes.
20. Clameur du public qui varie selon le nombre d'éliminés.
21. Réglages son séparés (musique / effets) et bouton muet bien visible.

### Déroulé du jeu
22. Difficulté progressive : questions faciles au début, plus dures quand il reste peu de joueurs.
23. Annonce de la catégorie 2 secondes avant la question (suspense).
24. Statistiques après chaque question : « 62 % ont répondu B ».
25. Révélation progressive des réponses choisies par le public (sièges qui s'allument par couleur).
26. Compte à rebours de 3 secondes avant le lancement d'une émission.
27. Option présentateur : durée de réflexion (10 / 15 / 20 s).
28. Option présentateur : thèmes autorisés pour l'émission.
29. Anti-égalité : en cas d'élimination simultanée de tous, question de départage.
30. Mode automatique : la question suivante se lance seule après 6 s si le présentateur est absent.
31. Transfert du rôle de présentateur si celui-ci se déconnecte trop longtemps.
32. Spectateurs : réponse « pour le fun » sans impact, avec leur propre score.

### Questions
33. Champ difficulté (1 à 3) dans chaque question.
34. Anecdote courte affichée après la révélation (« Le saviez-vous ? »).
35. Questions avec image (drapeau, tableau, silhouette d'animal).
36. Questions audio (extrait sonore, cri d'animal).
37. Ne jamais reposer une question déjà vue par la salle pendant la session.
38. Signalement d'une question erronée par les joueurs (bouton discret).
39. Packs thématiques (Jeux vidéo, Cinéma, Spécial Belgique…) choisis par le présentateur.
40. Outil d'import de questions depuis un tableur.

### Accès et social
41. Login sans Discord : pseudo libre + personnage.
42. Lien d'invitation direct (`/s/ABCD`) et QR code affiché par le présentateur.
43. Salle privée avec code ou salle publique listée.
44. Chat rapide limité à des phrases prédéfinies (pas de modération à faire).
45. Historique des émissions et classement de la soirée.

### Technique et qualité
46. Mode « écran TV » pour le présentateur (plein écran, gros texte, à projeter).
47. Accessibilité : contraste, tailles de texte, sous-titres des sons, navigation clavier.
48. Mode performance (2D) pour vieux téléphones, choisi automatiquement.
49. Tests automatiques de la logique de partie (cœurs, éjection, fin).
50. Déploiement https (Render ou VPS) avec redémarrage auto et sauvegarde des salles en cours.

## Ordre conseillé
1. Nouveau nom + direction artistique (tout le reste en dépend).
2. Login pseudo + création de personnage.
3. Amphithéâtre 3D avec les personnages.
4. Son.
5. Déroulé (difficulté progressive, stats, anecdotes).
6. Déploiement.
