# Feuille de route — Le Roi du Gradin

Les règles du jeu ne changent pas. Tout ce qui touche au déroulé est une **option du présentateur, désactivée par défaut**.

## Fait (41 sur 50)

### L'émission
- [x] 1 Générique d'ouverture (survol de la salle, titre, fanfare)
- [x] 2 Annonce du thème avant chaque question (panneau qui pivote, gros plan sur l'animateur) — les 15 s commencent à l'affichage de la question
- [x] 3 Caméra qui change de plan, avec des coupes franches comme en régie
- [x] 4 Lumières rouges et ampoules qui clignotent sur les 5 dernières secondes, noir à zéro
- [x] 5 Applaudimètre à aiguille (part de bonnes réponses)
- [x] 6 Générique de fin qui défile (rang et question d'éjection)
- [x] 7 Podium 3D des 3 premiers + confettis
- [x] 8 Chaises qui s'éteignent après une éjection
- [x] 9 Figurants dans les sièges vides (moins de 30 joueurs)
- [x] 10 Page de pub rétro (bouton du présentateur entre deux questions)

### Personnages
- [x] 11 Barbe, bouc, favoris, mulet, pattes d'éph, nœud pap, boucles d'oreilles, collier
- [x] 12 Palettes vintage (Disco, Velours côtelé, Néon, Sépia)
- [x] 13 Expressions : panique à 3 s sans réponse, déçu après une erreur
- [x] 14 Pancarte personnalisée (14 caractères, filtrée)
- [x] 15 Couronne débloquée par une victoire
- [x] 16 Photo souvenir depuis la loge
- [x] 17 Micro pour le présentateur
- [x] 18 « Jumeau » : mêmes formes, nouvelles couleurs

### Options du présentateur
- [x] 19 Temps de réponse 10 / 15 / 20 s
- [ ] 20 Difficulté progressive — *demande d'abord de noter la difficulté des 356 questions (29)*
- [x] 21 Pilote automatique
- [x] 22 Départage (tout le monde repart à 1 cœur)
- [x] 23 Thème au choix entre 3 avant chaque question
- [x] 24 Finale à deux sur la scène (après au moins une éjection)
- [x] 25 Rangées ouvertes 3 / 5 / 7
- [x] 26 Salle privée
- [x] 27 Retirer un joueur avant le début
- [x] 28 Présentateur absent 60 s → pilote automatique, il reprend la main à son retour

### Questions
- [ ] 29 Difficulté 1 à 3 sur chaque question — *travail de rédaction*
- [~] 30 « Le saviez-vous ? » — *l'affichage est prêt (5e élément d'une question), les anecdotes restent à écrire*
- [ ] 31 Questions à image (drapeaux, blasons, sommets) — *il faut des images libres de droits*
- [ ] 32 Questions sonores — *il faut des sons libres de droits*
- [x] 33 Pas de répétition d'une question dans la même salle
- [x] 34 Bouton « signaler » (visible dans les journaux Render)
- [ ] 35 Éditeur de questions en ligne — *Render gratuit efface les fichiers à chaque redémarrage : il faudrait une base de données*
- [ ] 36 Packs saisonniers — *travail de rédaction*

### Social et Suisse
- [x] 37 Lien d'invitation /s/CODE + QR code
- [x] 38 Mode écran TV (plein écran, gros texte)
- [x] 39 Réactions : 14 émotes animées avec bulle (Salut, Applaudir, Danser, Haha, Oh non, Bravo, Réfléchir, Facepalm, Pleurer, Cœurs, Frimer, Yodler, Saluer, Bof)
- [x] 40 Classement de la soirée
- [ ] 41 Allemand et italien — *traduire l'interface et les 356 questions*
- [ ] 42 Équipes par canton

### Accessibilité
- [x] 43 Icônes ✓ / ✗ en plus des couleurs
- [x] 44 Taille du texte (3 tailles)
- [x] 45 Sous-titres des sons
- [x] 46 Raccourcis clavier (A-D / 1-4 répondre, Espace action du présentateur, 1-9 émotes, Échap fermer)
- [x] 47 Affichage 3D / 3D légère (le plan 2D a été retiré)

### Technique
- [x] 48 Tests automatiques (7 scénarios) lancés sur GitHub à chaque envoi
- [ ] 49 Sauvegarde des salles pendant un redémarrage — *impossible sur Render gratuit (disque effacé) ; possible avec une petite base de données*
- [x] 50 Statistiques anonymes : `/api/stats` (questions les plus ratées / réussies)

## Reste à faire
Surtout du contenu (difficulté, anecdotes, packs, traductions, images, sons) et deux chantiers qui demandent une base de données (éditeur en ligne, sauvegarde des salles).

---

# Lot de nouveautés (choisies dans les 50 idées)
Options du présentateur (désactivées par défaut, sauf le joker) :
- [x] 1 Joker : passer une question sans perdre de cœur, une fois par émission (bouton ou touche J)
- [x] 2 Manches vrai ou faux : une question sur 4, 8 secondes
- [x] 5 Équipes (2 à 4) : chacun choisit la sienne, la dernière équipe debout gagne
- [x] 6 Marathon : 20 questions, pas d'éjection, 10 points + jusqu'à 5 points de vitesse
- [x] 7 Cœur bonus : 3 bonnes réponses d'affilée rendent un cœur (expliqué dans les options et avant la 1re question)
- [x] 9 Prime de vitesse : le plus rapide est annoncé et mis sous un projecteur
- [ ] 10 Question surprise de Gégé : retirée à ta demande
- [x] 11 Roue des thèmes
- [x] 12 Drapeaux dessinés par code (53 drapeaux, nouveau thème « Drapeaux »)
- [x] 13 Écran géant derrière Gégé, 17 rideau du générique, 18 jingle par thème, 19 mur d'ampoules au rythme de la musique
- [x] 16 Projecteur sur le plus rapide, 20 feux d'artifice, 21 Gégé plus vivant, 22 figurants qui se lèvent et applaudissent
- [x] 23 Tenues (costume, robe disco, survêtement, chemise hawaïenne), 24 objets à tenir (pom-pom, ballon, drapeaux suisse et cantonaux, fanion…)
- [x] 26 Badges (10) qui débloquent couronne, trophée, baguette étoile, mégaphone ; 27 fiche joueur ; 28 siège favori
- [x] 31 Messages rapides, 39 « Le saviez-vous ? » (100 anecdotes), 44 difficulté progressive, 50 reconnexion express
- [x] Nouveau : thème choisi par vote du public ou par un candidat tiré au sort ; décor du fond (arcs-en-ciel, soleil, faisceaux)
- [ ] 8 Paris : gardés de côté

# 50 nouvelles idées (à trier ensemble)
Rien de tout ça ne change les règles de base sans ton accord : ce sont des **options** ou des **modes** en plus.

## Modes et règles optionnelles
1. **Jokers** : un par joueur et par émission (50/50, chrono gelé 5 s, voir ce que le public a répondu).
2. **Manche « Vrai ou faux »** : questions éclair à 2 choix, 5 secondes.
3. **Question d'estimation** pour départager : « En quelle année… ? », le plus proche gagne.
4. **Finale éclair** : quand il reste 2 joueurs, 5 questions de 5 secondes d'affilée.
5. **Mode équipes** : 2 à 4 couleurs dans les gradins, la dernière équipe debout gagne.
6. **Mode marathon** : pas d'éjection, un score qui s'accumule sur 20 questions.
7. **Cœur bonus** : 3 bonnes réponses d'affilée rendent un cœur (plafonné à 3).
8. **Pari** : avant une question, miser un cœur pour en gagner deux.
9. **Prime de vitesse** : le plus rapide à bien répondre est mis en avant.
10. **Question surprise de Gégé** : une question absurde par émission, juste pour rire.
11. **Thèmes à la roue** : une roue de la fortune choisit le thème, animée en 3D.
12. **Questions à image générées par code** : drapeaux, formes de pays, cadrans (aucun fichier à télécharger).

## Spectacle
13. **Écran géant dans le décor** : la question s'affiche aussi sur un écran 3D au-dessus de la scène.
14. **Boule à facettes** qui tourne et projette des reflets pendant l'attente.
15. **Ralenti** sur l'éjection d'un candidat.
16. **Projecteur** sur le joueur le plus rapide.
17. **Rideau de scène** qui s'ouvre au générique.
18. **Jingle propre à chaque thème**.
19. **Mur d'ampoules** qui clignote au rythme de la musique.
20. **Feux d'artifice** et pluie de paillettes pour le gagnant.
21. **Gégé plus vivant** : il pointe le gagnant, se tape le front quand personne ne trouve.
22. **Figurants qui applaudissent** et se lèvent aux moments forts.

## Personnages
23. **Plus de tenues** : costume, robe disco, survêtement, chemise hawaïenne.
24. **Objets à tenir** : pom-pom, ballon, mini-drapeau suisse ou cantonal.
25. **Animal sur les genoux** : chat, chien, marmotte.
26. **Badges et cosmétiques à débloquer** (10 victoires, sans faute, survivant à 1 cœur…).
27. **Fiche joueur** : victoires, pourcentage de bonnes réponses, thème préféré.
28. **Siège favori** retenu d'une émission à l'autre.
29. **Démarche d'entrée** : chaque joueur choisit son animation en s'asseyant.
30. **Partage du personnage** en image pour les réseaux.

## Social
31. **Messages rapides** prédéfinis (« Trop facile ! », « Je savais ! »).
32. **Réactions aux autres** : applaudir la bonne réponse d'un candidat précis.
33. **Salles permanentes** avec un nom (« Les Fondus du jeudi ») et leur classement.
34. **Défi du jour** : les mêmes 10 questions pour tout le monde, classement de la journée.
35. **Grande finale de soirée** : les gagnants de plusieurs émissions s'affrontent.
36. **Vote du public** : les spectateurs élisent leur candidat chouchou.
37. **Récapitulatif d'émission** à la fin : toutes les questions, les réponses, qui a trouvé quoi.
38. **Classement hebdomadaire** des meilleurs joueurs.

## Questions et contenu
39. **« Le saviez-vous ? »** sur les questions les plus surprenantes (l'affichage existe déjà).
40. **Packs saisonniers** : Escalade, Noël, Fête nationale, Carnaval.
41. **Questions proposées par les joueurs**, validées par le présentateur.
42. **Allemand et italien**.
43. **Page de relecture** des questions signalées.
44. **Difficulté progressive** (maintenant que chaque question a son niveau) : facile au début, difficile en finale.

## Confort et technique
45. **Application installable** sur téléphone (icône sur l'écran d'accueil).
46. **Vibration** du téléphone sur une erreur ou une éjection.
47. **Mode contraste élevé**.
48. **Sauvegarde des salles** pour survivre aux redémarrages du serveur.
49. **Tableau de bord des statistiques** (questions les plus ratées, thèmes favoris).
50. **Reconnexion express** : retrouver sa place même après avoir fermé l'onglet.

## Mes 5 préférées (effet maximal pour l'effort)
- **44 Difficulté progressive** : quasi gratuite maintenant que les niveaux existent.
- **1 Jokers** : ajoute de la stratégie et du suspense.
- **13 Écran géant dans le décor + 14 boule à facettes** : gros gain d'ambiance.
- **37 Récapitulatif d'émission** : les joueurs adorent revoir leurs réponses.
- **5 Mode équipes** : parfait pour une soirée entre amis.
