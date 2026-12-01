// Répliques de Gégé, le présentateur automatique. Utilisées pour ses bulles dans le jeu, pour le fichier
// TEXTES-NARRATEUR.txt (à faire enregistrer par une vraie voix) et, si enregistrées, jouées au bon moment.
// Plusieurs variantes par moment, tirées au hasard. Pas de pseudo dans les phrases : on ne les connaît pas à l'avance.
const LINES = {
  welcome: [
    "Entrez, entrez ! Les gradins sont chauds, les projecteurs aussi. Installez-vous, ça va bientôt commencer !",
    "Ah, de la visite ! Choisissez votre fauteuil, essuyez vos lunettes et réveillez vos neurones !",
    "Bienvenue dans Les Paris Sont Ouverts, l’émission où les fauteuils sont moelleux et les questions piquantes !",
  ],
  countdown: [
    "Plus que vingt secondes ! Ceux qui hésitent encore, c’est maintenant ou jamais !",
    "Attention, départ dans vingt secondes ! Ajustez vos pattes d’éph et accrochez-vous à vos sièges !",
  ],
  intro: [
    "Mesdames et messieurs, bonsoir ! Trois cœurs chacun, quinze secondes par question, et une seule couronne. Que le spectacle commence !",
    "Bonsoir et bienvenue dans Les Paris Sont Ouverts ! Une erreur, un cœur en moins. Trois erreurs, et c’est le grand saut hors du plateau !",
    "Lumières, musique, candidats ! Bienvenue dans l’émission où seul le dernier debout repart avec la couronne !",
  ],
  go: [
    "Top chrono !",
    "À vous de jouer, et pas de panique !",
    "Le sablier est retourné !",
    "Concentration maximale… c’est parti !",
  ],
  allGood: [
    "Sans faute ! Je n’ai jamais vu un public aussi brillant !",
    "Tout le monde a trouvé ! Je vais devoir corser les questions, moi !",
    "Cent pour cent ! Vous avez triché, ou vous êtes tous des génies ?",
  ],
  nobody: [
    "Personne ! Pas un seul ! Celle-là, je la garde pour mes dîners de famille.",
    "Aïe aïe aïe… zéro bonne réponse. On va faire comme si de rien n’était.",
    "Silence radio dans les gradins ! Elle était vicieuse, celle-là, je l’avoue.",
  ],
  mixed: [
    "Bravo à ceux qui ont trouvé ! Pour les autres… il vous reste des cœurs, non ?",
    "Les gradins sont coupés en deux ! Voilà qui promet pour la suite !",
    "Certains ont eu le nez fin… et d’autres le nez dans le guidon !",
  ],
  eject: [
    "Et hop ! Un candidat s’envole du plateau. Applaudissez bien fort pour son départ !",
    "Éjection ! Le fauteuil est encore chaud, mais il est vide.",
    "Un candidat nous quitte… on le regrettera au moins jusqu’à la prochaine question !",
  ],
  ejectMany: [
    "Hécatombe ! Les fauteuils se vident à vue d’œil !",
    "Plusieurs éjections d’un coup ! Je n’avais pas vu ça depuis 1974 !",
  ],
  tie: [
    "Tout le monde tombe en même temps ? Ah non, pas sur mon plateau ! Un cœur chacun, et on continue !",
    "Égalité parfaite ! Le règlement est formel : on relance la machine, avec un cœur chacun !",
  ],
  finale: [
    "Plus que deux candidats… Les projecteurs se braquent sur eux : c’est la grande finale !",
    "Nous y voilà, la finale ! Retenez votre souffle, ça va se jouer à un cheveu !",
  ],
  departage: [
    "Égalité parfaite en finale ! Place à la question de départage : le plus proche l’emporte !",
    "Personne ne tombe seul ? Alors on sort les calculettes : le plus proche du bon chiffre gagne !",
  ],
  repechage: [
    "Coup de théâtre ! Les parieurs ont fait fortune et remontent sur le plateau avec un cœur !",
    "Incroyable ! Grâce à leurs bucks, des éliminés reviennent dans la course !",
  ],
  winner: [
    "Mesdames et messieurs, il n’en reste qu’un ! Voici notre roi du gradin !",
    "Confettis, fanfare, et tonnerre d’applaudissements pour notre grand gagnant !",
    "Couronne sur la tête et sourire jusqu’aux oreilles : bravo au nouveau roi du gradin !",
  ],
  tieEnd: [
    "Égalité ! Plusieurs rois pour un seul gradin… la couronne va devoir se partager !",
    "Incroyable, ils tombent tous ensemble ! Ce soir, la couronne a plusieurs propriétaires. Bravo !",
  ],
  outro: [
    "C’était Les Paris Sont Ouverts ! Restez dans les parages, une nouvelle émission arrive tout de suite !",
    "Merci, merci ! Gardez vos places au chaud, on remet ça dans un instant !",
  ],
  tf: [
    "Manche éclair : vrai ou faux ? Pas le temps de réfléchir, suivez votre instinct !",
    "Vrai ou faux ? Une chance sur deux… mais laquelle ?",
  ],
  fastest: [
    "Mention spéciale pour la main la plus rapide du plateau !",
    "Quelle vitesse ! Le projecteur est pour notre champion de la rapidité !",
  ],
  teamWin: [
    "C’est une victoire d’équipe ! Les derniers debout portent haut les couleurs de leur clan !",
    "Une équipe entière sur le toit du gradin ! Bravo à tous ses membres !",
  ],
  marathonEnd: [
    "Fin du marathon ! Vingt questions, des points plein les poches : voici le classement !",
    "Le marathon est terminé ! Reprenez votre souffle, on compte les points !",
  ],
  hello: ["Bonsoir, c’est Gégé ! Cravate ajustée, sourire réglé : je suis prêt pour l’émission !"],
};

// annonce du thème : deux répliques propres à chaque thème
const ANN = {
  "Suisse": ["Et maintenant, une question cent pour cent helvétique !", "Thème Suisse : sortez le couteau suisse, vous allez en avoir besoin !"],
  "Montagnes & Alpes": ["On prend de l’altitude : thème montagnes et Alpes !", "Chaussez vos skis, direction les sommets !"],
  "Géographie": ["Sortez vos boussoles, on part en géographie !", "Tour du monde express : thème géographie !"],
  "Histoire": ["Remontons le temps : thème histoire !", "Dépoussiérez vos manuels, voici l’histoire !"],
  "Sciences": ["Blouses blanches et lunettes de protection : c’est l’heure des sciences !", "Thème sciences : que les petits génies lèvent la main !"],
  "Espace": ["Trois, deux, un… décollage pour l’espace !", "Enfilez vos combinaisons, on part dans les étoiles !"],
  "Nature & animaux": ["Silence dans la savane : thème nature et animaux !", "Les bêtes sont lâchées : nature et animaux !"],
  "Corps humain": ["Docteur, docteur ! Thème corps humain !", "Prenez votre pouls : on parle du corps humain !"],
  "Langue française": ["Attention à l’orthographe : thème langue française !", "À vos dictionnaires : voici la langue française !"],
  "Littérature": ["Ouvrez grand vos livres : thème littérature !", "Il était une fois… une question de littérature !"],
  "Art": ["Pinceaux et chevalets : place à l’art !", "Vernissage surprise : thème art !"],
  "Musique": ["Montez le son : c’est l’heure de la musique !", "Do, ré, mi… thème musique !"],
  "Cinéma & séries": ["Silence, on tourne : thème cinéma et séries !", "Pop-corn en main, voici le cinéma !"],
  "Jeux vidéo en images": ["Regardez bien l’écran : jeux vidéo en images !", "Consoles et décors de légende : jeux vidéo en images !"],
  "Anime en images": ["Ouvrez grand les yeux : anime en images !", "Des décors tout droit sortis des animés : anime en images !"],
  "Jeux vidéo": ["Manettes en main : thème jeux vidéo !", "Insérez une pièce : on passe aux jeux vidéo !"],
  "Sport": ["Échauffez-vous bien : voici le sport !", "Coup de sifflet : thème sport !"],
  "Gastronomie": ["Mettez votre tablier : thème gastronomie !", "Ça sent bon sur le plateau : voici la gastronomie !"],
  "Inventions": ["Eurêka ! Thème inventions !", "Place aux génies du bricolage : voici les inventions !"],
  "Mythologie": ["Les dieux nous regardent : thème mythologie !", "Attention aux monstres : on passe à la mythologie !"],
  "Maths & logique": ["Calculatrices interdites : thème maths et logique !", "Musclez vos neurones : voici maths et logique !"],
  "BD": ["Bulles et cases : thème bande dessinée !", "Sortez vos albums : place à la BD !"],
  "Célébrités": ["Tapis rouge et flashs : thème célébrités !", "Ils font la une des magazines : thème célébrités !"],
  "Télévision": ["Restez devant votre poste : thème télévision !", "Télécommande en main : on parle télé !"],
  "Vie quotidienne": ["Rien de plus normal… ou presque : thème vie quotidienne !", "Thème vie quotidienne : les pièges sont partout, même dans la cuisine !"],
  "Informatique & web": ["Redémarrez vos neurones : thème informatique et web !", "Connexion établie : thème informatique !"],
  "Loisirs": ["Jeux, passe-temps et dimanches pluvieux : thème loisirs !", "Thème loisirs : détendez-vous… mais pas trop !"],
  "Anime": ["Bandeau sur le front et cri de guerre : thème anime !", "Thème anime : que la force du manga soit avec vous !"],
  "Monuments": ["Valises prêtes : on part visiter les monuments du monde !", "Thème monuments : vous les avez sûrement vus en carte postale !"],
  "Cartes": ["Sortez l’atlas : à qui appartient cette silhouette ?", "Thème cartes : reconnaîtrez-vous le pays à son contour ?"],
  "Drapeaux": ["Hissez les couleurs : thème drapeaux !", "Petit tour des mâts du monde entier : voici les drapeaux !"],
  "Culture générale": ["Un peu de tout, beaucoup de pièges : culture générale !", "Thème culture générale : tout peut arriver !"],
};
function announceLines(categories) {
  const o = {};
  for (const c of categories) o["ann:" + c] = ANN[c] || [`Et maintenant… ${c.replace(/&/g, "et")} !`, `Thème suivant : ${c.replace(/&/g, "et")} !`];
  return o;
}

// phrase de révélation propre à chaque question
const revealText = answer => `La bonne réponse était : ${answer} !`;

module.exports = { LINES, announceLines, revealText };
