// Thème « Maths & logique » : questions maison (lot vers 400). [niveau, question, bonne réponse, 3 mauvaises]
// Deuxième partie générée : calcul mental (produits, carrés, pourcentages, conversions), avec des pièges plausibles.
const Q = [
// ---------- Logique et devinettes ----------
[2,"Un fermier a 17 moutons ; tous sauf 9 meurent. Combien en reste-t-il ?","9",["8","17","0"]],
[2,"Si vous doublez le deuxième d’une course, quelle place prenez-vous ?","Deuxième",["Premier","Troisième","Dernier"]],
[2,"Un nénuphar double de taille chaque jour et couvre l’étang en 48 jours. Quand en couvre-t-il la moitié ?","Le 47e jour",["Le 24e jour","Le 46e jour","Le 12e jour"]],
[2,"5 machines font 5 objets en 5 minutes. Combien de minutes faut-il à 100 machines pour 100 objets ?","5",["100","20","1"]],
[3,"Un tiroir contient des chaussettes noires et blanches. Combien faut-il en prendre au minimum, sans regarder, pour avoir une paire ?","3",["2","4","5"]],
[2,"Combien de fois peut-on soustraire 10 de 100 ?","Une seule fois",["10 fois","9 fois","11 fois"]],
[2,"Un père et son fils ont 36 ans à eux deux ; le père a 30 ans de plus. Quel âge a le fils ?","3 ans",["6 ans","5 ans","4 ans"]],
[2,"Quel nombre faut-il ajouter à 1 000 pour obtenir le double de 750 ?","500",["250","750","1 000"]],
[3,"Combien de fois l’aiguille des minutes et celle des heures se superposent-elles en 12 heures ?","11",["12","24","10"]],
[2,"Quel est le plus petit nombre entier positif ?","1",["0","−1","0,1"]],
[2,"Combien de carrés compte un échiquier, si l’on compte aussi les grands carrés ?","204",["64","128","100"]],
[3,"Une horloge sonne 6 coups en 5 secondes. Combien de temps lui faut-il pour sonner 12 coups ?","11 secondes",["10 secondes","12 secondes","13 secondes"]],
[3,"Combien de poignées de main échangent 5 personnes qui se saluent toutes une fois ?","10",["5","20","25"]],
[3,"Combien de matchs faut-il dans un tournoi à élimination directe de 64 joueurs ?","63",["64","32","127"]],
[2,"Si aujourd’hui est lundi, quel jour serons-nous dans 100 jours ?","Mercredi",["Lundi","Jeudi","Dimanche"]],
[2,"Combien de faces visibles a un cube posé sur une table, vu de partout ?","5",["6","4","3"]],
[3,"Combien de chiffres faut-il pour numéroter les pages d’un livre de 100 pages ?","192",["100","200","189"]],
[2,"Quelle est la probabilité de faire un 6 avec un dé classique ?","1 sur 6",["1 sur 2","1 sur 3","1 sur 12"]],
[3,"Quelle est la probabilité de faire deux 6 en lançant deux dés ?","1 sur 36",["1 sur 12","1 sur 6","1 sur 18"]],
[3,"Quelle est la somme la plus probable en lançant deux dés ?","7",["6","8","12"]],
[3,"Combien de combinaisons possibles compte un cadenas à 4 chiffres de 0 à 9 ?","10 000",["9 999","1 000","40"]],
[3,"De combien de façons peut-on ranger 4 livres différents sur une étagère ?","24",["16","12","4"]],
[3,"Combien de mots de 3 lettres différentes peut-on former avec A, B et C ?","6",["3","9","27"]],
[2,"Dans une classe, 30 % sont des garçons et il y a 14 filles. Combien d’élèves en tout ?","20",["30","44","24"]],
[2,"Un article à 80 francs est soldé à −25 %. Quel est son nouveau prix ?","60 francs",["55 francs","65 francs","70 francs"]],
[3,"Un prix augmente de 10 %, puis baisse de 10 %. Par rapport au prix de départ, il est…","1 % plus bas",["Identique","1 % plus haut","10 % plus bas"]],
[2,"Un train parcourt 180 km en 2 heures. Quelle est sa vitesse moyenne ?","90 km/h",["180 km/h","60 km/h","360 km/h"]],
[2,"À 60 km/h, combien de temps faut-il pour parcourir 15 km ?","15 minutes",["4 minutes","25 minutes","30 minutes"]],
[3,"Un aller à 60 km/h et un retour à 40 km/h : quelle est la vitesse moyenne sur le trajet ?","48 km/h",["50 km/h","45 km/h","52 km/h"]],
// ---------- Nombres ----------
[2,"Comment appelle-t-on un nombre divisible seulement par 1 et par lui-même ?","Un nombre premier",["Un nombre pair","Un nombre parfait","Un nombre entier"]],
[3,"Quel est le plus petit nombre parfait, égal à la somme de ses diviseurs ?","6",["1","12","28"]],
[3,"Quel est le deuxième nombre parfait ?","28",["12","24","496"]],
[2,"Quel est le plus grand nombre à deux chiffres ?","99",["98","100","90"]],
[2,"Comment appelle-t-on le résultat d’une multiplication ?","Le produit",["La somme","Le quotient","La différence"]],
[2,"Comment appelle-t-on le résultat d’une division ?","Le quotient",["Le produit","Le reste","Le dividende"]],
[2,"Comment appelle-t-on le résultat d’une soustraction ?","La différence",["La somme","Le produit","Le quotient"]],
[2,"Que vaut n’importe quel nombre (sauf zéro) à la puissance 0 ?","1",["0","Le nombre lui-même","L’infini"]],
[2,"Pourquoi ne peut-on pas diviser par zéro ?","Le résultat n’est pas défini",["Le résultat vaut zéro","Le résultat vaut un","C’est permis seulement pour 1"]],
[2,"Comment appelle-t-on un nombre multiplié par lui-même ?","Son carré",["Son double","Sa racine","Son inverse"]],
[2,"Quel est l’inverse de 4 ?","0,25",["−4","0,4","4,0"]],
[3,"Combien de zéros compte un billion en français ?","12",["9","15","18"]],
[3,"Combien vaut un « gogol » ?","1 suivi de 100 zéros",["1 suivi de 1 000 zéros","1 milliard de milliards","L’infini"]],
[3,"Quel nombre romain s’écrit « MMM » ?","3 000",["300","30 000","1 003"]],
[3,"Comment s’écrit 49 en chiffres romains ?","XLIX",["IL","XXXXIX","LIX"]],
[3,"Comment s’écrit 1999 en chiffres romains ?","MCMXCIX",["MIM","MDCCCCXCIX","MXMIX"]],
[2,"Comment s’écrit 2 en binaire ?","10",["2","11","01"]],
[3,"Quelle base de numération utilise les chiffres de 0 à 9 et les lettres de A à F ?","L’hexadécimal",["Le binaire","L’octal","Le décimal"]],
[3,"Quel peuple comptait en base 60, ce qui explique nos 60 minutes ?","Les Babyloniens",["Les Égyptiens","Les Grecs","Les Romains"]],
[3,"Quel peuple d’Amérique centrale comptait en base 20 ?","Les Mayas",["Les Incas","Les Aztèques seuls","Les Olmèques"]],
// ---------- Géométrie ----------
[2,"Comment appelle-t-on un angle de plus de 90° et de moins de 180° ?","Un angle obtus",["Un angle aigu","Un angle droit","Un angle plat"]],
[2,"Comment appelle-t-on un angle de moins de 90° ?","Un angle aigu",["Un angle obtus","Un angle droit","Un angle rentrant"]],
[2,"Combien de degrés mesure un angle plat ?","180°",["90°","360°","270°"]],
[2,"Combien de degrés compte un tour complet ?","360°",["180°","100°","400°"]],
[3,"Combien de degrés mesure chaque angle d’un hexagone régulier ?","120°",["60°","108°","135°"]],
[3,"Combien de degrés mesure chaque angle d’un pentagone régulier ?","108°",["72°","90°","120°"]],
[2,"Comment appelle-t-on un quadrilatère dont les quatre côtés sont égaux ?","Un losange",["Un rectangle","Un trapèze","Un parallélogramme"]],
[2,"Comment appelle-t-on un quadrilatère avec seulement deux côtés parallèles ?","Un trapèze",["Un losange","Un rectangle","Un carré"]],
[2,"Comment appelle-t-on la droite qui coupe un segment en son milieu, à angle droit ?","La médiatrice",["La médiane","La bissectrice","La hauteur"]],
[3,"Comment appelle-t-on la droite qui coupe un angle en deux angles égaux ?","La bissectrice",["La médiatrice","La médiane","La tangente"]],
[2,"Comment appelle-t-on une droite qui touche un cercle en un seul point ?","Une tangente",["Une sécante","Un diamètre","Une corde"]],
[2,"Quelle est la longueur du diamètre d’un cercle de rayon 5 cm ?","10 cm",["5 cm","2,5 cm","15,7 cm"]],
[3,"Quelle est l’aire d’un triangle de base 10 cm et de hauteur 6 cm ?","30 cm²",["60 cm²","16 cm²","36 cm²"]],
[3,"Quel est le volume d’un pavé de 2 × 3 × 4 cm ?","24 cm³",["9 cm³","12 cm³","26 cm³"]],
[3,"Si on double le côté d’un carré, son aire est multipliée par…","4",["2","8","3"]],
[2,"Combien de faces a un octaèdre ?","8",["6","10","12"]],
[3,"Combien de faces a un icosaèdre ?","20",["12","16","24"]],
[3,"Combien existe-t-il de polyèdres réguliers convexes (solides de Platon) ?","5",["3","7","10"]],
[2,"Quelle forme a une boîte de conserve ?","Un cylindre",["Un cône","Un prisme","Une pyramide"]],
[2,"Quelle forme a un cornet de glace ?","Un cône",["Un cylindre","Une pyramide","Une sphère"]],
[3,"Quel solide a 5 faces, dont une base carrée ?","Une pyramide à base carrée",["Un cube","Un prisme triangulaire","Un tétraèdre"]],
// ---------- Histoire des maths ----------
[3,"Quel théorème permet de calculer des longueurs avec des droites parallèles dans un triangle ?","Le théorème de Thalès",["Le théorème de Pythagore","Le théorème de Fermat","Le théorème de Pick"]],
[3,"Quel mathématicien français a donné son nom aux coordonnées d’un graphique (x, y) ?","René Descartes",["Blaise Pascal","Pierre de Fermat","Joseph Fourier"]],
[3,"Quel mathématicien français a laissé un « dernier théorème » resté sans preuve pendant 350 ans ?","Pierre de Fermat",["René Descartes","Évariste Galois","Blaise Pascal"]],
[3,"Quel mathématicien britannique a démontré le dernier théorème de Fermat en 1994 ?","Andrew Wiles",["Alan Turing","John Nash","Stephen Hawking"]],
[3,"Quel jeune mathématicien français, mort en duel à 20 ans, a fondé une théorie qui porte son nom ?","Évariste Galois",["Blaise Pascal","Henri Poincaré","Joseph Fourier"]],
[3,"Quel mathématicien allemand aurait calculé enfant la somme des nombres de 1 à 100 en un instant ?","Carl Friedrich Gauss",["Leonhard Euler","Bernhard Riemann","David Hilbert"]],
[3,"Quel problème a rendu célèbre le mathématicien russe Grigori Perelman, qui a refusé un million de dollars ?","La conjecture de Poincaré",["Le théorème de Fermat","L’hypothèse de Riemann","Le problème P = NP"]],
[3,"Quelle récompense est souvent appelée le « Nobel des mathématiques » ?","La médaille Fields",["Le prix Abel","Le prix Turing","La médaille Copley"]],
[3,"Quelle mathématicienne iranienne a été la première femme à recevoir la médaille Fields, en 2014 ?","Maryam Mirzakhani",["Emmy Noether","Sophie Germain","Hypatie"]],
[3,"Quelle mathématicienne d’Alexandrie, dans l’Antiquité, a été tuée en 415 ?","Hypatie",["Sophie Germain","Ada Lovelace","Émilie du Châtelet"]],
[3,"Quel signe mathématique a été inventé par Robert Recorde en 1557, avec deux traits parallèles ?","Le signe égal",["Le signe plus","Le signe multiplié","Le signe racine"]],
[3,"Quel symbole couché ressemblant à un 8 représente l’infini ?","∞",["∑","∂","∅"]],
[3,"Quel symbole grec majuscule désigne une somme ?","Σ (sigma)",["Π (pi)","Δ (delta)","Ω (oméga)"]],
// ---------- Divers ----------
[3,"L’an 2100 sera-t-il bissextile ?","Non",["Oui","Seulement en Europe","On ne le sait pas encore"]],
[2,"Combien de secondes y a-t-il dans une minute et demie ?","90",["60","150","130"]],
[2,"Combien de centimètres y a-t-il dans un kilomètre ?","100 000",["1 000","10 000","1 000 000"]],
[2,"Combien de millilitres y a-t-il dans un litre ?","1 000",["100","10","10 000"]],
[3,"Combien de litres contient un mètre cube ?","1 000",["100","10","10 000"]],
[2,"Quelle heure est-il 45 minutes après 23 h 30 ?","0 h 15",["23 h 75","1 h 15","0 h 45"]],
[3,"Quel est le plus petit nombre qui se divise par 2, 3, 4, 5 et 6 ?","60",["30","120","20"]],
[3,"Quel est le PGCD de 12 et 18 ?","6",["3","2","36"]],
[3,"Quel est le PPCM de 4 et 6 ?","12",["24","2","10"]],
];
// ---------- Calcul mental généré ----------
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const near = (a, d) => [...new Set(d.map(x => a + x).filter(x => x !== a && x >= 0))].slice(0, 3).map(fmt);
const G = [];
for (const [x, y] of [[13, 7], [17, 6], [19, 4], [23, 3], [14, 8], [16, 9], [18, 7], [21, 6], [24, 5], [27, 4], [32, 3], [15, 15], [12, 13], [11, 17], [25, 8], [35, 4], [45, 6], [9, 99], [12, 25], [125, 8]])
  G.push([x * y > 300 ? 3 : 2, `Combien font ${x} × ${y} ?`, fmt(x * y), near(x * y, [10, -10, x, -y, 1])]);
for (const n of [14, 15, 16, 17, 18, 19, 21, 25, 30, 50])
  G.push([n > 20 ? 2 : 3, `Combien vaut ${n} au carré ?`, fmt(n * n), near(n * n, [n, -n, 10, -10])]);
for (const [p, v] of [[20, 150], [15, 80], [5, 240], [75, 60], [12, 50], [30, 90], [40, 250], [1, 3000]])
  G.push([2, `Combien font ${p} % de ${v} ?`, fmt(p * v / 100), near(p * v / 100, [p, -p / 5, v / 10, 5, -5].map(Math.round))]);
for (const [a, b] of [[1000, 375], [2026, 1291], [500, 129], [1001, 999], [365, 52]])
  G.push([2, `Combien font ${fmt(a)} − ${fmt(b)} ?`, fmt(a - b), near(a - b, [10, -10, 100, 1])]);
for (const [q, a, w] of [
  ["Combien de mètres font 3,5 kilomètres ?", "3 500", ["350", "35 000", "3 050"]],
  ["Combien de minutes font 3 heures et quart ?", "195", ["180", "315", "190"]],
  ["Combien de secondes compte une heure et demie ?", "5 400", ["3 600", "9 000", "4 500"]],
  ["Combien de jours compte une période de 6 semaines ?", "42", ["36", "48", "40"]],
  ["Combien font 0,1 × 0,1 ?", "0,01", ["0,1", "0,001", "1"]],
  ["Combien font 1/2 + 1/4 ?", "3/4", ["2/6", "1/6", "2/4"]],
  ["Combien font 1/3 de 90 ?", "30", ["33", "27", "45"]],
  ["Combien font 2/5 de 100 ?", "40", ["25", "20", "50"]],
  ["Combien font 7 au cube ?", "343", ["49", "21", "777"]],
  ["Combien font 2 puissance 8 ?", "256", ["16", "128", "512"]],
]) G.push([2, q, a, w]);
for (const [x, y] of [[144, 12], [225, 15], [1000, 8], [96, 6], [84, 7], [132, 11], [630, 9], [728, 8], [1 << 10, 16], [3600, 24]])
  G.push([x / y > 50 ? 3 : 2, `Combien font ${fmt(x)} ÷ ${y} ?`, fmt(x / y), near(x / y, [y, -y, 10, 2])]);
for (const n of [196, 225, 289, 361, 400, 625, 900, 1024, 2500, 10000])
  G.push([3, `Quelle est la racine carrée de ${fmt(n)} ?`, fmt(Math.sqrt(n)), near(Math.sqrt(n), [1, -1, 10, 2])]);
for (const [seq, a, w] of [
  ["1, 3, 5, 7, 9", "11", ["10", "12", "13"]], ["2, 6, 18, 54", "162", ["108", "72", "216"]], ["1, 2, 4, 7, 11", "16", ["15", "14", "17"]],
  ["81, 27, 9, 3", "1", ["0", "2", "1,5"]], ["1, 8, 27, 64", "125", ["100", "81", "216"]], ["0, 1, 3, 6, 10", "15", ["14", "16", "13"]],
  ["5, 10, 20, 40", "80", ["60", "45", "100"]], ["1, 2, 6, 24", "120", ["48", "96", "72"]], ["10, 9, 7, 4", "0", ["1", "2", "−1"]],
  ["3, 5, 9, 17", "33", ["25", "31", "34"]], ["1, 4, 7, 10", "13", ["12", "14", "11"]], ["2, 5, 11, 23", "47", ["46", "35", "45"]],
  ["J, F, M, A, M", "J", ["A", "S", "O"]], ["L, M, M, J, V", "S", ["D", "L", "M"]], ["U, D, T, Q, C", "S", ["H", "N", "D"]],
]) G.push([3, `Quel élément vient ensuite : ${seq}, … ?`, a, w]);
for (const [q, a, w] of [
  ["Combien de zéros compte cent mille ?", "5", ["4", "6", "3"]],
  ["Combien font 99 + 99 + 99 ?", "297", ["299", "279", "303"]],
  ["Combien font 11 × 11 ?", "121", ["111", "122", "112"]],
  ["Combien font 101 × 101 ?", "10 201", ["10 101", "11 011", "10 001"]],
  ["Combien font 5 × 5 × 5 × 5 ?", "625", ["125", "500", "3 125"]],
  ["Combien font 1 − 0,01 ?", "0,99", ["0,9", "0,09", "0,999"]],
  ["Combien font 0,2 × 50 ?", "10", ["100", "1", "25"]],
  ["Combien font 3/4 − 1/2 ?", "1/4", ["1/2", "2/2", "1/8"]],
  ["Combien font 2/3 de 120 ?", "80", ["60", "40", "90"]],
  ["Combien font 125 % de 40 ?", "50", ["45", "60", "65"]],
]) G.push([2, q, a, w]);
for (const [x, y] of [[29, 3], [31, 4], [42, 5], [55, 4], [66, 3], [75, 4], [88, 5], [99, 9], [111, 9], [250, 4], [33, 33], [14, 14]])
  G.push([2, `Combien font ${x} fois ${y} ?`, fmt(x * y), near(x * y, [10, -10, y, 1])]);
module.exports = Q.concat(G).map(([lvl, q, a, w]) => ["Maths & logique", q, a, w, null, { lvl }]);
